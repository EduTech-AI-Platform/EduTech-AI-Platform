import { useCallback, useEffect, useRef, useState } from "react";
import { HTTP, statusOf } from "../api/interview.errors";
import { startRecording, RECORDING_ERRORS, type Recorder } from "../utils/recorder";

export type DictationState = "idle" | "recording" | "transcribing";

export const MAX_RECORDING_SECONDS = 120;
export const MIN_RECORDING_SECONDS = 1;

export const DICTATION_NOTICES = {
    denied: "The microphone is blocked. Allow it in the browser, or type your answer.",
    missing: "No microphone was found. Type your answer instead.",
    unsupported: "Recording needs a microphone and a secure page. Type your answer instead.",
    unavailable: "Dictation is not available right now. You can type your answer.",
    limit: "This question was dictated too many times. Type your answer instead.",
    unusable: "That recording could not be used. Try a shorter one, or type your answer.",
    tooShort: "That was too short to hear. Press Dictate and speak a little longer.",
    silence: "Nothing was heard. Check your microphone and try again.",
} as const;

const TICK_MS = 1000;

interface DictationOptions {
    available: boolean;
    transcribe: (audio: Blob) => Promise<string>;
    onText: (text: string) => void;
}

function noticeOf(error: unknown): string {
    const name = error instanceof Error ? error.name : "";
    if (name === RECORDING_ERRORS.denied) return DICTATION_NOTICES.denied;
    if (name === RECORDING_ERRORS.missing) return DICTATION_NOTICES.missing;
    if (name === RECORDING_ERRORS.unsupported) return DICTATION_NOTICES.unsupported;
    const status = statusOf(error);
    if (status === HTTP.tooManyRequests) return DICTATION_NOTICES.limit;
    if (status === HTTP.badRequest || status === HTTP.payloadTooLarge) return DICTATION_NOTICES.unusable;
    return DICTATION_NOTICES.unavailable;
}

export function useDictation({ available, transcribe, onText }: DictationOptions) {
    const [state, setState] = useState<DictationState>("idle");
    const [seconds, setSeconds] = useState(0);
    const [notice, setNotice] = useState<string | null>(null);
    const recorderRef = useRef<Recorder | null>(null);
    const timerRef = useRef<number | null>(null);
    const secondsRef = useRef(0);
    const finishRef = useRef<() => Promise<void>>(async () => undefined);
    const transcribeRef = useRef(transcribe);
    const onTextRef = useRef(onText);

    useEffect(() => {
        transcribeRef.current = transcribe;
        onTextRef.current = onText;
    }, [transcribe, onText]);

    const clearTimer = useCallback(() => {
        if (timerRef.current !== null) window.clearInterval(timerRef.current);
        timerRef.current = null;
    }, []);

    const finish = useCallback(async () => {
        const recorder = recorderRef.current;
        if (!recorder) return;
        recorderRef.current = null;
        clearTimer();
        if (secondsRef.current < MIN_RECORDING_SECONDS) {
            recorder.cancel();
            setState("idle");
            setNotice(DICTATION_NOTICES.tooShort);
            return;
        }
        setState("transcribing");
        try {
            const audio = await recorder.stop();
            const text = (await transcribeRef.current(audio)).trim();
            if (text) onTextRef.current(text);
            else setNotice(DICTATION_NOTICES.silence);
        } catch (error) {
            setNotice(noticeOf(error));
        }
        setState("idle");
    }, [clearTimer]);

    useEffect(() => {
        finishRef.current = finish;
    }, [finish]);

    const start = useCallback(async () => {
        if (!available || state !== "idle") return;
        setNotice(null);
        try {
            recorderRef.current = await startRecording();
        } catch (error) {
            setNotice(noticeOf(error));
            return;
        }
        secondsRef.current = 0;
        setSeconds(0);
        setState("recording");
        timerRef.current = window.setInterval(() => {
            secondsRef.current += 1;
            setSeconds(secondsRef.current);
            if (secondsRef.current >= MAX_RECORDING_SECONDS) void finishRef.current();
        }, TICK_MS);
    }, [available, state]);

    useEffect(() => () => {
        clearTimer();
        recorderRef.current?.cancel();
        recorderRef.current = null;
    }, [clearTimer]);

    return { state, seconds, notice, start: () => void start(), stop: () => void finish() };
}
