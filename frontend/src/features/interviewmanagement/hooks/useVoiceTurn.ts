import { transcriptReady } from "../utils/responseTiming";
import { useCallback, useEffect, useRef, useState } from "react";
import { openLiveDictation, type LiveApi } from "../utils/liveDictation";
import { useBargeIn } from "./useBargeIn";
import { HTTP, statusOf } from "../api/interview.errors";
import type { AnswerMeta, Dictation } from "../types/interview.types";
import { RECORDING_ERRORS, startRecording, type Recorder } from "../utils/recorder";

export type TurnPhase = "waiting" | "answering" | "transcribing" | "failed";

export interface TurnLimits {
    silencePromptSeconds: number;
    answerLimitSeconds: number;
    extensionSeconds?: number;
    maxRepeats: number | null;
}

interface VoiceTurnOptions {
    stream?: MediaStream | null;
    deadline?: number;
    expired?: boolean;
    onTimeout?: () => void;
    onInterrupt?: () => void;
    reading: boolean;
    readingExpected: boolean;
    paused?: boolean;
    canHear: boolean;
    level: number;
    limits: TurnLimits;
    liveApi?: LiveApi;
    transcribe: (audio: Blob) => Promise<Dictation>;
    prepareRecording?: () => Promise<void>;
    onSubmit: (text: string, meta: AnswerMeta, saved?: Promise<boolean>) => void;
    onRepeat: () => void;
    onFallback?: (reason: string, draft?: string) => void;
}

export const SEGMENT_SECONDS = 100;
export const START_GRACE_MS = 2500;
export const TURN_NOTICES = {
    nothingHeard: "I did not hear an answer. Speak when you are ready.",
    denied: "The microphone is blocked. Allow microphone access or check your devices, then record your answer again.",
    unavailable: "Voice recording is unavailable. Check your microphone and devices, then record your answer again.",
    limit: "Voice processing has reached its limit. Your audio is kept on this device. Retry later or contact the interviewer.",
    noMoreRepeats: "The question cannot be repeated again. Answer as best you can.",
} as const;

const SILENCE: Dictation = { text: "", repeatRequested: false };
const SPEECH_LEVEL = 0.12;
const MIN_SPOKEN_SECONDS = 3;
const TICK_MS = 1000;

function noticeOf(error: unknown): string {
    if (error instanceof Error && error.name === RECORDING_ERRORS.denied) return TURN_NOTICES.denied;
    return statusOf(error) === HTTP.tooManyRequests ? TURN_NOTICES.limit : TURN_NOTICES.unavailable;
}

export function useVoiceTurn(options: VoiceTurnOptions) {
    const [armed, setArmed] = useState(0);
    const [failureKind, setFailureKind] = useState<"recording" | "transcription" | "limit" | null>(null);
    const [phase, setPhase] = useState<TurnPhase>("waiting");
    const [clockOn, setClockOn] = useState(false);
    const [extension, setExtension] = useState(0);
    const extensionRef = useRef(0);
    const recentSpeech = useRef<boolean[]>([]);
    const [elapsed, setElapsed] = useState(0);
    const [silentFor, setSilentFor] = useState(0);
    const [spoke, setSpoke] = useState(false);
    const [repeats, setRepeats] = useState(0);
    const [notice, setNotice] = useState<string | null>(null);

    const latest = useRef(options);
    const phaseRef = useRef<TurnPhase>("waiting");
    const recorderRef = useRef<Recorder | null>(null);
    const segmentsRef = useRef<Promise<Dictation>[]>([]);
    const elapsedRef = useRef(0);
    const lastSpeechRef = useRef(0);
    const spokeRef = useRef(false);
    const readSeenRef = useRef(false);
    const startingRef = useRef(false);
    const preparation = useRef({ generation: 0 });
    const repeatsRef = useRef(0);
    const alive = useRef(true);
    const captureReady = useRef(false);
    const interrupted = useRef(false);
    const live = useRef<ReturnType<typeof openLiveDictation> | null>(null);
    const failedParts = useRef<{ audio: Blob; result?: Dictation }[]>([]);
    useEffect(() => { alive.current = true; return () => { alive.current = false; }; }, []);
    useBargeIn(options.stream, !!options.onInterrupt && options.reading && armed > 0 && (phase === "waiting" || phase === "answering"), () => {
        if (!captureReady.current) return;
        if (phaseRef.current === "waiting") recorderRef.current?.markStart?.();
        interrupted.current = true;
        spokeRef.current = true;
        setSpoke(true);
        latest.current.onInterrupt?.();
    });
    useEffect(() => {
        if (options.expired || !options.onInterrupt || !options.stream || phase !== "waiting" || recorderRef.current || startingRef.current) return;
        const currentPreparation = preparation.current;
        const ticket = ++currentPreparation.generation;
        startingRef.current = true;
        void startRecording(options.stream).then((recorder) => {
            if (ticket !== currentPreparation.generation || !alive.current) { recorder.cancel(); return; }
            startingRef.current = false;
            recorderRef.current = recorder;
            if (latest.current.liveApi && latest.current.stream && typeof AudioWorkletNode !== "undefined") {
                live.current?.cancel();
                live.current = openLiveDictation(latest.current.stream, latest.current.liveApi);
            }
            captureReady.current = true;
            setArmed((current) => current + 1);
        }).catch((error) => {
            if (ticket !== currentPreparation.generation || !alive.current) return;
            startingRef.current = false;
            phaseRef.current = "failed";
            setPhase("failed");
            setFailureKind("recording");
            setClockOn(false);
            setNotice(noticeOf(error));
        });
        return () => {
            if (ticket === currentPreparation.generation) {
                currentPreparation.generation++;
                startingRef.current = false;
            }
        };
    }, [options.expired, options.onInterrupt, options.stream, phase]);

    useEffect(() => {
        latest.current = options;
    });

    const move = useCallback((next: TurnPhase) => {
        phaseRef.current = next;
        setPhase(next);
    }, []);

    const begin = useCallback(async () => {
        if (latest.current.expired || startingRef.current || phaseRef.current !== "waiting") return;
        startingRef.current = true;
        try {
            if (!recorderRef.current) recorderRef.current = await startRecording(latest.current.stream);
            if (!alive.current) { recorderRef.current?.cancel(); recorderRef.current = null; return; }
            const { liveApi, stream } = latest.current;
            if (!live.current && liveApi && stream && typeof AudioWorkletNode !== "undefined") {
                live.current = openLiveDictation(stream, liveApi);
            }
            if (live.current && !interrupted.current) await live.current.prepareCapture();
            if (!alive.current || latest.current.expired || !recorderRef.current) {
                startingRef.current = false;
                live.current?.cancel();
                return;
            }
            if (latest.current.onInterrupt && !interrupted.current) recorderRef.current.markStart?.();
        } catch (error) {
            startingRef.current = false;
            if (!alive.current) return;
            move("failed");
            setFailureKind("recording");
            setClockOn(false);
            setNotice(noticeOf(error));
            return;
        }
        startingRef.current = false;
        captureReady.current = true;
        setArmed((current) => current + 1);
        live.current?.activate(interrupted.current);
        recentSpeech.current = [];
        lastSpeechRef.current = elapsedRef.current;
        move("answering");
        setClockOn(true);
    }, [move]);

    const repeat = useCallback(() => {
        const { limits } = latest.current;
        if (limits.maxRepeats !== null && repeatsRef.current >= limits.maxRepeats) return;
        repeatsRef.current += 1;
        setRepeats(repeatsRef.current);
        live.current?.cancel();
        live.current = null;
        recorderRef.current?.cancel();
        recorderRef.current = null;
        captureReady.current = false;
        setArmed(0);
        interrupted.current = false;
        segmentsRef.current = [];
        readSeenRef.current = false;
        setSilentFor(0);
        setNotice(null);
        move("waiting");
        latest.current.onRepeat();
    }, [move]);

    const askAgain = useCallback(() => {
        const { limits } = latest.current;
        if (limits.maxRepeats !== null && repeatsRef.current >= limits.maxRepeats) {
            setNotice(TURN_NOTICES.noMoreRepeats);
            move("waiting");
            void begin();
            return;
        }
        repeat();
    }, [begin, move, repeat]);

    const finish = useCallback(async (cutShort: boolean) => {
        if (phaseRef.current !== "answering" || (latest.current.paused && !latest.current.expired)) return;
        setNotice(null);
        const sent = performance.now();
        move("transcribing");
        setClockOn(false);
        const recorder = recorderRef.current;
        recorderRef.current = null;
        captureReady.current = false;
        setArmed(0);
        let recordingFailed = true;
        try {
            const streamed = live.current?.finish();
            const saved = latest.current.prepareRecording?.().then(() => true, () => false);
            await Promise.all(segmentsRef.current);
            if (recorder) failedParts.current.push({ audio: await recorder.stop() });
            segmentsRef.current = [];
            if (!alive.current) return;
            recordingFailed = false;
            const transcript = await streamed;
            live.current?.cancel();
            live.current = null;
            if (!alive.current) return;
            const parts: Dictation[] = [];
            if (transcript) parts.push(transcript);
            else {
                for (const part of failedParts.current) {
                    if (!alive.current) return;
                    part.result ??= await latest.current.transcribe(part.audio);
                    parts.push(part.result);
                }
                if (!parts.length) parts.push(SILENCE);
            }
            if (!alive.current) return;
            if (latest.current.paused && !latest.current.expired) {
                move("failed");
                setNotice("Turn the required recording devices back on, then retry sending your answer.");
                return;
            }
            segmentsRef.current = [];
            failedParts.current = [];
            setFailureKind(null);
            const heard = parts.filter((part) => part.text.trim());
            const text = heard.map((part) => part.text.trim()).join(" ");
            if (Date.now() >= (latest.current.deadline ?? Infinity)) {
                if (text && !heard.every((part) => part.repeatRequested)) {
                    latest.current.onSubmit(text, { cutShort: true, repeats: repeatsRef.current }, ...(saved ? [saved] as const : []));
                } else latest.current.onTimeout?.();
                return;
            }
            if (text && latest.current.readingExpected && heard.every((part) => part.repeatRequested)) {
                askAgain();
                return;
            }
            const coordination = text.toLocaleLowerCase().replace(/[.,!?]/g, "").trim();
            if (["đợi một chút", "chờ một chút", "chờ tôi một chút", "đợi tôi một chút", "just a moment", "give me a moment", "one moment please"].includes(coordination)) {
                setNotice("Take your time. Your answer has not been sent; the interview timer continues.");
                move("waiting");
                void begin();
                return;
            }
            if (!text) {
                setNotice(TURN_NOTICES.nothingHeard);
                move("waiting");
                void begin();
                return;
            }
            if (!alive.current) return;
            transcriptReady(sent);
            latest.current.onSubmit(text, { cutShort, repeats: repeatsRef.current }, ...(saved ? [saved] as const : []));
        } catch (error) {
            if (recordingFailed) recorder?.cancel();
            if (!alive.current) return;
            move("failed");
            if (recordingFailed) {
                segmentsRef.current = [];
                setFailureKind("recording");
                setNotice(failedParts.current.length
                    ? "The latest recording segment could not be processed. Earlier segments are kept locally. Record that part again."
                    : "The recording could not be processed. Record your answer again.");
            } else if (statusOf(error) === HTTP.tooManyRequests) {
                setFailureKind("limit");
                setNotice(TURN_NOTICES.limit);
            } else {
                setFailureKind("transcription");
                setNotice("Your audio is kept on this device. Retry transcription to send your answer.");
            }
        }
    }, [askAgain, begin, move]);

    const rotate = useCallback(async () => {
        const previous = recorderRef.current;
        if (!previous) return;
        try {
            const next = await startRecording(latest.current.stream);
            if (!alive.current || phaseRef.current !== "answering") { next.cancel(); return; }
            recorderRef.current = next;
            segmentsRef.current.push(previous.stop().then((audio) => { failedParts.current.push({ audio }); return SILENCE; }));
        } catch {
            recorderRef.current = previous;
        }
    }, []);

    useEffect(() => {
        if (options.expired) {
            if (phaseRef.current === "answering") void finish(true);
            else if (phaseRef.current === "waiting") {
                live.current?.cancel();
                live.current = null;
                recorderRef.current?.cancel();
                recorderRef.current = null;
                latest.current.onTimeout?.();
            }
            return undefined;
        }
        if (phase !== "waiting") return undefined;
        if (options.reading) {
            readSeenRef.current = true;
            return undefined;
        }
        const delay = readSeenRef.current || !options.readingExpected ? 0 : START_GRACE_MS;
        const timer = window.setTimeout(() => void begin(), delay);
        return () => window.clearTimeout(timer);
    }, [phase, options.reading, options.readingExpected, options.expired, begin, armed, finish]);

    useEffect(() => {
        if (!clockOn) return undefined;
        const timer = window.setInterval(() => {
            elapsedRef.current += 1;
            const now = elapsedRef.current;
            setElapsed(now);
            if (phaseRef.current === "answering") {
                const { canHear, level, limits } = latest.current;
                const heard = canHear ? level > SPEECH_LEVEL : now - lastSpeechRef.current >= 0;
                if (canHear && heard) lastSpeechRef.current = now;
                if (!spokeRef.current && (canHear ? heard : now >= MIN_SPOKEN_SECONDS)) {
                    spokeRef.current = true;
                    setSpoke(true);
                }
                setSilentFor(canHear ? now - lastSpeechRef.current : 0);
                const recent = recentSpeech.current;
                recent.push(canHear && heard && !latest.current.paused && !latest.current.reading);
                if (recent.length > 4) recent.shift();
                const left = limits.answerLimitSeconds - now;
                if (limits.extensionSeconds && !extensionRef.current && left >= 0 && left <= 3
                        && recent.filter(Boolean).length >= 2 && now - lastSpeechRef.current <= 1
                        && !latest.current.paused && !latest.current.reading) {
                    const roomLeft = Math.floor(((latest.current.deadline ?? Infinity) - Date.now()) / TICK_MS);
                    const extra = Math.min(limits.extensionSeconds, roomLeft - left);
                    if (extra > 0) {
                        extensionRef.current = extra;
                        setExtension(extra);
                    }
                }
                if (!latest.current.reading && now >= limits.answerLimitSeconds + extensionRef.current) void finish(true);
                else if (now % SEGMENT_SECONDS === 0) void rotate();
            }
        }, TICK_MS);
        return () => window.clearInterval(timer);
    }, [clockOn, finish, rotate]);

    useEffect(() => () => {
        live.current?.cancel();
        live.current = null;
        recorderRef.current?.cancel();
        recorderRef.current = null;
    }, []);

    const retry = useCallback(() => {
        if (latest.current.paused || phaseRef.current !== "failed") return;
        if (failureKind === "recording") {
            elapsedRef.current = 0;
            lastSpeechRef.current = 0;
            spokeRef.current = false;
            interrupted.current = false;
            setElapsed(0);
            setSilentFor(0);
            setSpoke(false);
            setFailureKind(null);
            setNotice("Record the missing answer again. Earlier audio segments are still kept locally.");
            move("waiting");
            setArmed(0);
        } else if (failedParts.current.length) {
            move("answering");
            void finish(false);
        }
    }, [failureKind, finish, move]);
    const extend = useCallback(() => {
        const { limits, paused, reading, expired, deadline } = latest.current;
        const left = limits.answerLimitSeconds - elapsedRef.current;
        if (phaseRef.current !== "answering" || paused || reading || expired || extensionRef.current || left <= 0 || left > 30) return;
        const roomLeft = Math.floor(((deadline ?? Infinity) - Date.now()) / TICK_MS);
        const extra = Math.min(limits.extensionSeconds ?? 0, roomLeft - left);
        if (extra <= 0) return;
        extensionRef.current = extra;
        setExtension(extra);
    }, []);
    const done = useCallback(() => void finish(false), [finish]);

    return {
        phase,
        elapsed,
        extension,
        extend,
        silentFor,
        spoke,
        repeats,
        notice,
        done,
        retry,
        failureKind,
    };
}
