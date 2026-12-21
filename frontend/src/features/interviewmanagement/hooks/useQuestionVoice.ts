import { playbackStarted } from "../utils/responseTiming";
import { pcmWave } from "../utils/wav";
import { GEMINI_SAMPLE_RATE, questionStream } from "../utils/questionStream";
import { setAudioOutput } from "../utils/prejoinDevices";
import { useCallback, useEffect, useRef, useState } from "react";
import { HTTP, statusOf } from "../api/interview.errors";
import type { QuestionVoiceDriver } from "../utils/interviewerMedia";

export type VoiceState = "idle" | "loading" | "playing";

export const VOICE_NOTICES = {
    unavailable: "The question audio could not be loaded. Try listening again.",
    limit: "The audio request limit has been reached. Please contact the interviewer.",
    blocked: "Press Listen to hear the question.",
} as const;

const AUTO_PLAY_DELAY_MS = 0;

interface QuestionVoiceOptions {
    questionNumber: number | null;
    available: boolean;
    load: () => Promise<Blob | Response>;
    driver?: QuestionVoiceDriver;
    outputDeviceId?: string;
    volume?: number;
}

interface VoiceStatus {
    started?: boolean;
    ready?: boolean;
    number: number | null;
    state: VoiceState;
    notice: string | null;
}

interface CachedAudio {
    number: number;
    url: string;
    blob: Blob;
}

interface PendingAudio {
    number: number;
    url: Promise<string>;
}

const IDLE: VoiceStatus = { number: null, state: "idle", notice: null };

export function useQuestionVoice({ questionNumber, available, load, driver, outputDeviceId = "", volume = 1 }: QuestionVoiceOptions) {
    const [status, setStatus] = useState<VoiceStatus>(IDLE);
    const [autoPlay, setAutoPlay] = useState(true);
    const audioRef = useRef<HTMLAudioElement | null>(null);
    const driverRef = useRef(driver);
    const volumeRef = useRef(volume);
    useEffect(() => {
        volumeRef.current = Math.max(0, Math.min(1, volume));
        driver?.setVolume?.(volumeRef.current);
        if (audioRef.current) audioRef.current.volume = volumeRef.current;
    }, [volume, driver]);
    const activeDriver = useRef<QuestionVoiceDriver | null>(null);
    const cacheRef = useRef<CachedAudio | null>(null);
    const pendingRef = useRef<PendingAudio | null>(null);
    const ticketRef = useRef(0);
    const mountedRef = useRef(true);
    const loadRef = useRef(load);

    useEffect(() => {
        loadRef.current = load;
        driverRef.current = driver;
    }, [load, driver]);

    const current = status.number === questionNumber ? status : IDLE;

    const cancelPending = useCallback(() => {
        ticketRef.current += 1;
    }, []);

    const stopAudio = useCallback(() => {
        audioRef.current?.pause();
        audioRef.current = null;
        activeDriver.current?.stop();
        activeDriver.current = null;
    }, []);

    const release = useCallback(() => {
        if (cacheRef.current) URL.revokeObjectURL(cacheRef.current.url);
        cacheRef.current = null;
        pendingRef.current = null;
    }, []);

    const urlFor = useCallback((number: number, play: (stream: ReadableStream<Uint8Array>, format?: "pcm" | "mp3") => void): Promise<string> => {
        const cached = cacheRef.current;
        if (cached?.number === number) return Promise.resolve(cached.url);
        if (pendingRef.current?.number === number) return pendingRef.current.url;
        const url: Promise<string> = loadRef.current().then(async (data) => {
            if (!mountedRef.current || pendingRef.current?.url !== url) throw new Error("Question audio changed");
            let blob: Blob;
            if (data instanceof Blob) {
                blob = data;
            } else if (data.body && data.headers.get("content-type")?.startsWith("application/x-interview-pcm")) {
                const [live, replay] = questionStream(data.body).tee();
                play(live, "pcm");
                blob = pcmWave(await new Response(replay).arrayBuffer(), GEMINI_SAMPLE_RATE);
            } else if (data.body && data.headers.get("content-type")?.startsWith("application/x-interview-mp3")) {
                const [live, replay] = questionStream(data.body).tee();
                play(live);
                blob = await new Response(replay, { headers: { "Content-Type": "audio/mpeg" } }).blob();
            } else {
                blob = await data.blob();
            }
            if (!mountedRef.current || pendingRef.current?.url !== url) throw new Error("Question audio changed");
            if (cacheRef.current) URL.revokeObjectURL(cacheRef.current.url);
            const created = URL.createObjectURL(blob);
            cacheRef.current = { number, url: created, blob };
            return created;
        });
        const pending = { number, url };
        pendingRef.current = pending;
        url.catch(() => {
            if (pendingRef.current === pending) pendingRef.current = null;
        });
        return url;
    }, []);

    const listen = useCallback(async () => {
        if (questionNumber === null) return;
        const ticket = ++ticketRef.current;
        const report = (state: VoiceState, notice: string | null) => setStatus({ number: questionNumber, state, notice });
        const started = () => {
            if (ticket !== ticketRef.current) return;
            playbackStarted();
            setStatus({ number: questionNumber, state: "playing", notice: null, started: true });
        };
        const completed = () => setStatus({ number: questionNumber, state: "idle", notice: null, ready: true });
        stopAudio();
        report("loading", null);
        let url: string;
        let streaming: Promise<boolean> | undefined;
        let heard = false;
        try {
            url = await urlFor(questionNumber, (stream, format) => {
                const driver = driverRef.current;
                if (!driver?.playStream || ticket !== ticketRef.current) {
                    void stream.cancel().catch(() => undefined);
                    return;
                }
                activeDriver.current = driver;
                streaming = (async () => {
                    await driver.setOutputDevice?.(outputDeviceId);
                    if (ticket !== ticketRef.current) return false;
                    driver.setVolume?.(volumeRef.current);
                    await driver.playStream!(stream, () => { heard = true; started(); }, format);
                    return heard;
                })().catch(() => false);
            });
            if (streaming) {
                const finished = await streaming;
                if (ticket !== ticketRef.current) return;
                activeDriver.current = null;
                if (finished) { completed(); return; }
                if (heard) { report("idle", VOICE_NOTICES.unavailable); return; }
            }
        } catch (error) {
            if (ticket !== ticketRef.current) return;
            activeDriver.current?.stop();
            activeDriver.current = null;
            report("idle", statusOf(error) === HTTP.tooManyRequests ? VOICE_NOTICES.limit : VOICE_NOTICES.unavailable);
            return;
        }
        if (ticket !== ticketRef.current) return;
        const presenter = driverRef.current;
        const blob = cacheRef.current?.blob;
        if (presenter && blob) {
            activeDriver.current = presenter;
            report("playing", null);
            try {
                await presenter.setOutputDevice?.(outputDeviceId);
                if (ticket !== ticketRef.current) return;
                presenter.setVolume?.(volumeRef.current);
                await presenter.play(blob, started);
                if (ticket !== ticketRef.current) return;
                activeDriver.current = null;
                completed();
                return;
            } catch {
                if (ticket !== ticketRef.current) return;
                activeDriver.current = null;
            }
        }
        const audio = new Audio(url);
        audioRef.current = audio;
        audio.volume = volumeRef.current;
        audio.onended = () => {
            if (audioRef.current !== audio) return;
            audioRef.current = null;
            completed();
        };
        audio.onplaying = () => {
            if (audioRef.current === audio) started();
        };
        audio.onerror = () => {
            if (audioRef.current !== audio) return;
            audioRef.current = null;
            release();
            report("idle", VOICE_NOTICES.unavailable);
        };
        report("playing", null);
        try {
            await setAudioOutput(audio, outputDeviceId);
            if (ticket !== ticketRef.current || audioRef.current !== audio) return;
            await audio.play();
        } catch {
            if (audioRef.current !== audio) return;
            audioRef.current = null;
            report("idle", VOICE_NOTICES.blocked);
        }
    }, [questionNumber, stopAudio, urlFor, outputDeviceId, release]);

    const stop = useCallback((interrupted = false) => {
        cancelPending();
        stopAudio();
        setStatus({ number: questionNumber, state: "idle", notice: null, ready: interrupted });
    }, [cancelPending, questionNumber, stopAudio]);

    useEffect(() => {
        if (!available || !autoPlay || questionNumber === null) return;
        const timer = setTimeout(() => void listen(), AUTO_PLAY_DELAY_MS);
        return () => clearTimeout(timer);
    }, [available, autoPlay, questionNumber, listen]);

    useEffect(() => {
        if (questionNumber === null) {
            cancelPending();
            stopAudio();
        }
    }, [questionNumber, stopAudio, cancelPending]);

    useEffect(() => {
        mountedRef.current = true;
        return () => {
            mountedRef.current = false;
            cancelPending();
            stopAudio();
            setTimeout(() => {
                if (!mountedRef.current) release();
            }, AUTO_PLAY_DELAY_MS);
        };
    }, [cancelPending, release, stopAudio]);

    const interrupt = useCallback(() => stop(true), [stop]);

    return {
        ready: current.ready === true && questionNumber !== null,
        interrupt: current.started || current.ready ? interrupt : undefined,
        state: current.state,
        pending: available && autoPlay && questionNumber !== null && status.number !== questionNumber,
        notice: current.notice,
        autoPlay,
        listen: () => void listen(),
        stop: () => stop(),
        toggleAutoPlay: () => setAutoPlay((enabled) => !enabled),
    };
}
