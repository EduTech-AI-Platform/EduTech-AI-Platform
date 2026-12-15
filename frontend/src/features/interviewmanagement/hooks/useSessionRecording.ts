import { useCallback, useEffect, useRef, useState } from "react";
import { interviewApi } from "../api/interview.api";
import { startSessionRecorder, type RecordingKinds, type SessionRecorder } from "../utils/sessionRecorder";

export type RecordingPhase = "idle" | "requesting" | "ready" | "recording" | "denied" | "missing" | "unsupported" | "unavailable";

const DENIED = "NotAllowedError";
const MISSING = "NotFoundError";
const UNSUPPORTED = "NotSupportedError";

function phaseOf(error: unknown): RecordingPhase {
    const name = error instanceof Error ? error.name : "";
    if (name === DENIED) return "denied";
    if (name === MISSING) return "missing";
    if (name === UNSUPPORTED) return "unsupported";
    return "unavailable";
}

export function useSessionRecording(accessToken: string | null) {
    const [phase, setPhase] = useState<RecordingPhase>("idle");
    const [stream, setStream] = useState<MediaStream | null>(null);
    const [lostParts, setLostParts] = useState(false);
    const recorderRef = useRef<SessionRecorder | null>(null);
    const streamRef = useRef<MediaStream | null>(null);

    const release = useCallback(() => {
        streamRef.current?.getTracks().forEach((track) => track.stop());
        streamRef.current = null;
        recorderRef.current = null;
        setStream(null);
        setPhase("idle");
    }, []);

    useEffect(() => release, [release]);

    const prepare = useCallback(async (needsCamera: boolean) => {
        if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === "undefined") {
            setPhase("unsupported");
            return;
        }
        setPhase("requesting");
        try {
            const opened = await navigator.mediaDevices.getUserMedia({
                audio: { channelCount: 1, echoCancellation: true, noiseSuppression: true },
                video: needsCamera ? { width: { ideal: 640 }, height: { ideal: 480 }, frameRate: { ideal: 15 } } : false,
            });
            streamRef.current = opened;
            setStream(opened);
            setPhase("ready");
        } catch (error) {
            setPhase(phaseOf(error));
        }
    }, []);

    const begin = useCallback(async (kinds: RecordingKinds) => {
        const current = streamRef.current;
        if (!current || !accessToken || recorderRef.current) return;
        if (!kinds.audio && !kinds.video) {
            setPhase("recording");
            return;
        }
        try {
            recorderRef.current = await startSessionRecorder(current, {
                start: (kind, mimeType) => interviewApi.candidateMediaStart(accessToken, kind, mimeType),
                send: (kind, sequence, data) => interviewApi.candidateMediaChunk(accessToken, kind, sequence, data),
            }, kinds);
            setPhase("recording");
        } catch (error) {
            setPhase(phaseOf(error));
        }
    }, [accessToken]);

    const stopAndFlush = useCallback(async () => {
        const recorder = recorderRef.current;
        if (!recorder) return;
        await recorder.stopAndFlush();
        setLostParts(recorder.hasLostParts());
        recorderRef.current = null;
    }, []);

    return { phase, stream, lostParts, prepare, begin, stopAndFlush, release };
}
