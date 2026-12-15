import { useCallback, useEffect, useRef, useState } from "react";
import { HTTP, statusOf } from "../api/interview.errors";

export type VoiceState = "idle" | "loading" | "playing";

export const VOICE_NOTICES = {
    unavailable: "The voice is not available right now. Read the question on screen.",
    limit: "This question was already read out several times. Read it on screen.",
    blocked: "Press Listen to hear the question.",
} as const;

const AUTO_PLAY_DELAY_MS = 0;

interface QuestionVoiceOptions {
    questionNumber: number | null;
    available: boolean;
    load: () => Promise<Blob>;
}

interface VoiceStatus {
    number: number | null;
    state: VoiceState;
    notice: string | null;
}

interface CachedAudio {
    number: number;
    url: string;
}

interface PendingAudio {
    number: number;
    url: Promise<string>;
}

const IDLE: VoiceStatus = { number: null, state: "idle", notice: null };

export function useQuestionVoice({ questionNumber, available, load }: QuestionVoiceOptions) {
    const [status, setStatus] = useState<VoiceStatus>(IDLE);
    const [autoPlay, setAutoPlay] = useState(true);
    const audioRef = useRef<HTMLAudioElement | null>(null);
    const cacheRef = useRef<CachedAudio | null>(null);
    const pendingRef = useRef<PendingAudio | null>(null);
    const ticketRef = useRef(0);
    const mountedRef = useRef(true);
    const loadRef = useRef(load);

    useEffect(() => {
        loadRef.current = load;
    }, [load]);

    const current = status.number === questionNumber ? status : IDLE;

    const cancelPending = useCallback(() => {
        ticketRef.current += 1;
    }, []);

    const stopAudio = useCallback(() => {
        audioRef.current?.pause();
        audioRef.current = null;
    }, []);

    const release = useCallback(() => {
        if (cacheRef.current) URL.revokeObjectURL(cacheRef.current.url);
        cacheRef.current = null;
        pendingRef.current = null;
    }, []);

    const urlFor = useCallback((number: number): Promise<string> => {
        const cached = cacheRef.current;
        if (cached?.number === number) return Promise.resolve(cached.url);
        if (pendingRef.current?.number === number) return pendingRef.current.url;
        const url = loadRef.current().then((blob) => {
            if (cacheRef.current) URL.revokeObjectURL(cacheRef.current.url);
            const created = URL.createObjectURL(blob);
            cacheRef.current = { number, url: created };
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
        stopAudio();
        report("loading", null);
        let url: string;
        try {
            url = await urlFor(questionNumber);
        } catch (error) {
            if (ticket !== ticketRef.current) return;
            report("idle", statusOf(error) === HTTP.tooManyRequests ? VOICE_NOTICES.limit : VOICE_NOTICES.unavailable);
            return;
        }
        if (ticket !== ticketRef.current) return;
        const audio = new Audio(url);
        audioRef.current = audio;
        audio.onended = () => {
            if (audioRef.current !== audio) return;
            audioRef.current = null;
            report("idle", null);
        };
        report("playing", null);
        try {
            await audio.play();
        } catch {
            if (audioRef.current !== audio) return;
            audioRef.current = null;
            report("idle", VOICE_NOTICES.blocked);
        }
    }, [questionNumber, stopAudio, urlFor]);

    const stop = useCallback(() => {
        cancelPending();
        stopAudio();
        setStatus({ number: questionNumber, state: "idle", notice: null });
    }, [cancelPending, questionNumber, stopAudio]);

    useEffect(() => {
        if (!available || !autoPlay || questionNumber === null) return;
        const timer = setTimeout(() => void listen(), AUTO_PLAY_DELAY_MS);
        return () => clearTimeout(timer);
    }, [available, autoPlay, questionNumber, listen]);

    useEffect(() => {
        if (questionNumber === null) stopAudio();
    }, [questionNumber, stopAudio]);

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

    return {
        state: current.state,
        notice: current.notice,
        autoPlay,
        listen: () => void listen(),
        stop,
        toggleAutoPlay: () => setAutoPlay((enabled) => !enabled),
    };
}
