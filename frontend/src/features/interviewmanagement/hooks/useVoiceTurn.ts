import { useCallback, useEffect, useRef, useState } from "react";
import { HTTP, statusOf } from "../api/interview.errors";
import type { AnswerMeta } from "../types/interview.types";
import { RECORDING_ERRORS, startRecording, type Recorder } from "../utils/recorder";

export type TurnPhase = "waiting" | "answering" | "transcribing" | "failed";

export interface TurnLimits {
    silencePromptSeconds: number;
    answerLimitSeconds: number;
    maxRepeats: number | null;
}

interface VoiceTurnOptions {
    reading: boolean;
    readingExpected: boolean;
    canHear: boolean;
    level: number;
    limits: TurnLimits;
    transcribe: (audio: Blob) => Promise<string>;
    onSubmit: (text: string, meta: AnswerMeta) => void;
    onRepeat: () => void;
    onFallback: (reason: string) => void;
}

export const SEGMENT_SECONDS = 100;
export const START_GRACE_MS = 2500;
export const TURN_NOTICES = {
    nothingHeard: "I did not hear an answer. Speak when you are ready.",
    denied: "The microphone is blocked. Type your answer instead.",
    unavailable: "Your voice could not be turned into text. Type your answer instead.",
    limit: "Your voice was turned into text too many times for this question. Type your answer instead.",
} as const;

const SPEECH_LEVEL = 0.12;
const MIN_SPOKEN_SECONDS = 3;
const TICK_MS = 1000;

function noticeOf(error: unknown): string {
    if (error instanceof Error && error.name === RECORDING_ERRORS.denied) return TURN_NOTICES.denied;
    return statusOf(error) === HTTP.tooManyRequests ? TURN_NOTICES.limit : TURN_NOTICES.unavailable;
}

export function useVoiceTurn(options: VoiceTurnOptions) {
    const [phase, setPhase] = useState<TurnPhase>("waiting");
    const [clockOn, setClockOn] = useState(false);
    const [elapsed, setElapsed] = useState(0);
    const [silentFor, setSilentFor] = useState(0);
    const [spoke, setSpoke] = useState(false);
    const [repeats, setRepeats] = useState(0);
    const [notice, setNotice] = useState<string | null>(null);

    const latest = useRef(options);
    const phaseRef = useRef<TurnPhase>("waiting");
    const recorderRef = useRef<Recorder | null>(null);
    const segmentsRef = useRef<Promise<string>[]>([]);
    const elapsedRef = useRef(0);
    const lastSpeechRef = useRef(0);
    const spokeRef = useRef(false);
    const readSeenRef = useRef(false);
    const startingRef = useRef(false);
    const repeatsRef = useRef(0);

    useEffect(() => {
        latest.current = options;
    });

    const move = useCallback((next: TurnPhase) => {
        phaseRef.current = next;
        setPhase(next);
    }, []);

    const begin = useCallback(async () => {
        if (startingRef.current || phaseRef.current !== "waiting") return;
        startingRef.current = true;
        try {
            recorderRef.current = await startRecording();
        } catch (error) {
            startingRef.current = false;
            move("failed");
            latest.current.onFallback(noticeOf(error));
            return;
        }
        startingRef.current = false;
        lastSpeechRef.current = elapsedRef.current;
        move("answering");
        setClockOn(true);
    }, [move]);

    const finish = useCallback(async (cutShort: boolean) => {
        if (phaseRef.current !== "answering") return;
        setNotice(null);
        move("transcribing");
        setClockOn(false);
        const recorder = recorderRef.current;
        recorderRef.current = null;
        try {
            const last = recorder ? recorder.stop().then((audio) => latest.current.transcribe(audio)) : Promise.resolve("");
            const parts = await Promise.all([...segmentsRef.current, last]);
            segmentsRef.current = [];
            const text = parts.map((part) => part.trim()).filter(Boolean).join(" ");
            if (!text) {
                setNotice(TURN_NOTICES.nothingHeard);
                move("waiting");
                void begin();
                return;
            }
            latest.current.onSubmit(text, { cutShort, repeats: repeatsRef.current });
        } catch (error) {
            move("failed");
            latest.current.onFallback(noticeOf(error));
        }
    }, [begin, move]);

    const rotate = useCallback(async () => {
        const previous = recorderRef.current;
        if (!previous) return;
        try {
            const next = await startRecording();
            recorderRef.current = next;
            segmentsRef.current.push(previous.stop().then((audio) => latest.current.transcribe(audio)));
        } catch {
            recorderRef.current = previous;
        }
    }, []);

    useEffect(() => {
        if (phase !== "waiting") return undefined;
        if (options.reading) {
            readSeenRef.current = true;
            return undefined;
        }
        const delay = readSeenRef.current || !options.readingExpected ? 0 : START_GRACE_MS;
        const timer = window.setTimeout(() => void begin(), delay);
        return () => window.clearTimeout(timer);
    }, [phase, options.reading, options.readingExpected, begin]);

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
                if (now >= limits.answerLimitSeconds) void finish(true);
                else if (now % SEGMENT_SECONDS === 0) void rotate();
            }
        }, TICK_MS);
        return () => window.clearInterval(timer);
    }, [clockOn, finish, rotate]);

    useEffect(() => () => {
        recorderRef.current?.cancel();
        recorderRef.current = null;
    }, []);

    const repeat = useCallback(() => {
        const { limits } = latest.current;
        if (limits.maxRepeats !== null && repeatsRef.current >= limits.maxRepeats) return;
        repeatsRef.current += 1;
        setRepeats(repeatsRef.current);
        recorderRef.current?.cancel();
        recorderRef.current = null;
        segmentsRef.current = [];
        readSeenRef.current = false;
        setSilentFor(0);
        setNotice(null);
        move("waiting");
        latest.current.onRepeat();
    }, [move]);

    return {
        phase,
        elapsed,
        silentFor,
        spoke,
        repeats,
        notice,
        done: () => void finish(false),
        repeat,
    };
}
