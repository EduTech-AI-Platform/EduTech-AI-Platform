import { useCallback, useEffect, useRef, useState } from "react";
import { openRecordingJournal, recoverRecordings, type RecordingJournal } from "../utils/recordingRecovery";
import type { PreviewDevices } from "../utils/prejoinDevices";
import { HTTP, statusOf } from "../api/interview.errors";
import { interviewApi } from "../api/interview.api";
import { startSessionRecorder, type RecordingKinds, type SessionRecorder } from "../utils/sessionRecorder";

export type RecordingPhase = "idle" | "requesting" | "ready" | "recording" | "denied" | "missing" | "unsupported" | "unavailable";

const DENIED = "NotAllowedError";
const MISSING = "NotFoundError";
const UNSUPPORTED = "NotSupportedError";

export const INTERVIEW_CAMERA = {
    width: { ideal: 1280, max: 1280 },
    height: { ideal: 720, max: 720 },
    frameRate: { ideal: 24, max: 24 },
    aspectRatio: { ideal: 16 / 9 },
} satisfies MediaTrackConstraints;

function phaseOf(error: unknown): RecordingPhase {
    const name = error instanceof Error ? error.name : "";
    if (name === DENIED) return "denied";
    if (name === MISSING) return "missing";
    if (name === UNSUPPORTED) return "unsupported";
    return "unavailable";
}

export function useSessionRecording(accessToken: string | null, durationMinutes?: number | null, waitingForCapacity = false) {
    const [phase, setPhase] = useState<RecordingPhase>("idle");
    const [stream, setStream] = useState<MediaStream | null>(null);
    const [networkBlocked, setNetworkBlocked] = useState(false);
    const clearNetworkBlock = useCallback(() => setNetworkBlocked(false), []);
    const [lostParts, setLostParts] = useState(false);
    const [devices, setDevices] = useState<MediaDeviceInfo[]>([]);
    const [cameraId, setCameraId] = useState("");
    const [microphoneId, setMicrophoneId] = useState("");
    const [speakerId, setSpeakerId] = useState("");
    const [cameraEnabled, setCameraEnabled] = useState(true);
    const [microphoneEnabled, setMicrophoneEnabled] = useState(true);
    const [needsCamera, setNeedsCamera] = useState(false);
    const needsCameraRef = useRef(false);
    const preparationRef = useRef(0);
    const recorderRef = useRef<SessionRecorder | null>(null);
    const startingRef = useRef<Promise<boolean> | null>(null);
    const streamRef = useRef<MediaStream | null>(null);
    const openedDevicesRef = useRef({ camera: "", microphone: "" });

    const [active, setActive] = useState(false);
    const release = useCallback(() => {
        preparationRef.current += 1;
        const recorder = recorderRef.current;
        recorderRef.current = null;
        setActive(false);
        setNetworkBlocked(false);
        if (recorder) void recorder.discard?.().catch(() => undefined);
        streamRef.current?.getTracks().forEach((track) => track.stop());
        streamRef.current = null;
        setStream(null);
        setPhase("idle");
    }, []);

    useEffect(() => release, [release]);
    useEffect(() => {
        if (!waitingForCapacity || !active) return;
        const recorder = recorderRef.current;
        if (!recorder) return;
        const timer = window.setTimeout(() => {
            if (recorderRef.current !== recorder) return;
            void recorder.resume().catch(() => {
                if (recorderRef.current === recorder) setLostParts(true);
            });
        }, 5000);
        return () => window.clearTimeout(timer);
    }, [waitingForCapacity, active]);
    useEffect(() => {
        if (!lostParts && phase !== "recording") return;
        const warn = (event: BeforeUnloadEvent) => { event.preventDefault(); event.returnValue = ""; };
        window.addEventListener("beforeunload", warn);
        return () => window.removeEventListener("beforeunload", warn);
    }, [lostParts, phase]);

    const enumerate = useCallback(async () => {
        try {
            if (navigator.mediaDevices?.enumerateDevices) setDevices(await navigator.mediaDevices.enumerateDevices());
        } catch { setDevices([]); }
    }, []);

    useEffect(() => {
        const media = navigator.mediaDevices;
        media?.addEventListener?.("devicechange", enumerate);
        return () => media?.removeEventListener?.("devicechange", enumerate);
    }, [enumerate]);

    const prepare = useCallback(async (needsCamera: boolean, chosenCamera = cameraId, chosenMicrophone = microphoneId, preserveToggles = false) => {
        const ticket = ++preparationRef.current;
        if (recorderRef.current) {
            if (!streamRef.current?.getTracks().some((track) => track.readyState === "ended")) return;
            try { await recorderRef.current.stopAndFlush(); } catch { setLostParts(true); return; }
            recorderRef.current = null;
            setActive(false);
            setLostParts(false);
            if (ticket !== preparationRef.current) return;
        }
        needsCameraRef.current = needsCamera;
        setNeedsCamera(needsCamera);
        if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === "undefined") {
            setPhase("unsupported");
            return;
        }
        setPhase("requesting");
        try {
            const previous = streamRef.current;
            const audio = openedDevicesRef.current.microphone === chosenMicrophone
                ? previous?.getAudioTracks().filter((track) => track.readyState !== "ended") ?? [] : [];
            const video = needsCamera && openedDevicesRef.current.camera === chosenCamera
                ? previous?.getVideoTracks().filter((track) => track.readyState !== "ended") ?? [] : [];
            const retained = [...audio, ...video];
            const acquired = audio.length && (!needsCamera || video.length) ? null : await navigator.mediaDevices.getUserMedia({
                audio: audio.length ? false : { channelCount: 1, echoCancellation: true, noiseSuppression: true, ...(chosenMicrophone ? { deviceId: { exact: chosenMicrophone } } : {}) },
                video: needsCamera && !video.length ? { ...(chosenCamera ? { deviceId: { exact: chosenCamera } } : {}), ...INTERVIEW_CAMERA } : false,
            });
            if (ticket !== preparationRef.current) { acquired?.getTracks().forEach((track) => track.stop()); return; }
            const opened = retained.length ? new MediaStream([...retained, ...(acquired?.getTracks() ?? [])]) : acquired!;
            streamRef.current = opened;
            openedDevicesRef.current = { camera: chosenCamera, microphone: chosenMicrophone };
            previous?.getTracks().filter((track) => !retained.includes(track)).forEach((track) => track.stop());
            opened.getTracks().forEach((track) => {
                track.addEventListener?.("ended", () => {
                    if (streamRef.current === opened) setPhase("missing");
                }, { once: true });
            });
            if (preserveToggles) {
                opened.getAudioTracks?.().forEach((track) => { track.enabled = microphoneEnabled; });
                opened.getVideoTracks?.().forEach((track) => { track.enabled = cameraEnabled; });
            } else {
                setCameraEnabled(true);
                setMicrophoneEnabled(true);
            }
            setStream(opened);
            await enumerate();
            if (ticket === preparationRef.current) setPhase("ready");
        } catch (error) {
            if (ticket === preparationRef.current) setPhase(phaseOf(error));
        }
    }, [cameraId, microphoneId, cameraEnabled, microphoneEnabled, enumerate]);

    const [storageWarning, setStorageWarning] = useState(false);
    const [recovering, setRecovering] = useState(false);
    const [recoveryResult, setRecoveryResult] = useState<"expired" | "uploaded" | null>(null);
    useEffect(() => {
        let cancelled = false;
        let running = false;
        let timer: number | undefined;
        const recover = async () => {
            if (running || cancelled) return;
            window.clearTimeout(timer);
            running = true;
            try {
                const result = await recoverRecordings(interviewApi.candidateMediaChunk);
                if (!cancelled && result !== "idle") setRecoveryResult(result);
                if (!cancelled) setRecovering(false);
            } catch {
                if (!cancelled) {
                    setRecovering(true);
                    timer = window.setTimeout(recover, 30000);
                }
            } finally { running = false; }
        };
        queueMicrotask(() => { void recover(); });
        window.addEventListener("online", recover);
        return () => {
            cancelled = true;
            window.clearTimeout(timer);
            window.removeEventListener("online", recover);
        };
    }, []);

    const beginCapture = useCallback(async (kinds: RecordingKinds) => {
        const current = streamRef.current;
        if (!current || !accessToken || !microphoneEnabled || (kinds.video && !cameraEnabled)) return false;
        const ticket = preparationRef.current;
        if (recorderRef.current) {
            try {
                await recorderRef.current.resume?.();
                if (ticket !== preparationRef.current) return false;
                setLostParts(false);
                return true;
            } catch (error) {
                if (statusOf(error) === HTTP.forbidden) setNetworkBlocked(true);
                setLostParts(true);
                return false;
            }
        }
        if (!kinds.audio && !kinds.video) {
            setPhase("recording");
            return true;
        }
        let journal: RecordingJournal | undefined;
        try {
            if (typeof indexedDB !== "undefined" && navigator.locks && crypto.subtle) {
                journal = await openRecordingJournal(accessToken, interviewApi.candidateMediaChunk);
                if (ticket !== preparationRef.current) {
                    journal.release();
                    return false;
                }
            } else setStorageWarning(true);
            const recorder = await startSessionRecorder(current, {
                journal,
                onStorageError: () => setStorageWarning(true),
                start: (kind, mimeType, recorderId) => interviewApi.candidateMediaStart(accessToken, kind, mimeType, recorderId),
                send: async (kind, sequence, data, recorderId) => {
                    try { return await interviewApi.candidateMediaChunk(accessToken, kind, sequence, data, recorderId); }
                    catch (error) {
                        if (ticket === preparationRef.current && statusOf(error) === HTTP.forbidden) setNetworkBlocked(true);
                        throw error;
                    }
                },
                onPendingChange: (pending) => { if (ticket === preparationRef.current) setLostParts(pending); },
            }, kinds, durationMinutes);
            if (ticket !== preparationRef.current) { await recorder.discard(); return false; }
            recorderRef.current = recorder;
            setActive(true);
            setLostParts(false);
            setPhase("recording");
            return true;
        } catch (error) {
            journal?.release();
            if (ticket === preparationRef.current && statusOf(error) === HTTP.forbidden) setNetworkBlocked(true);
            current.getTracks().forEach((track) => track.stop());
            if (streamRef.current === current) {
                streamRef.current = null;
                setStream(null);
            }
            setPhase(phaseOf(error));
            return false;
        }
    }, [accessToken, microphoneEnabled, cameraEnabled, durationMinutes]);

    const begin = useCallback((kinds: RecordingKinds): Promise<boolean> => {
        if (startingRef.current) return startingRef.current;
        const starting = beginCapture(kinds).finally(() => {
            if (startingRef.current === starting) startingRef.current = null;
        });
        startingRef.current = starting;
        return starting;
    }, [beginCapture]);

    const stopAndFlush = useCallback(async () => {
        const recorder = recorderRef.current;
        if (!recorder) return;
        try {
            await recorder.stopAndFlush();
            setActive(false);
            if (recorder.hasLostParts()) throw new Error("Your recording has not been saved.");
            setLostParts(false);
            recorderRef.current = null;
        } catch (error) { setLostParts(true); throw error; }
    }, []);

    const flushForHandoff = useCallback(async () => {
        const recorder = recorderRef.current;
        if (!recorder) return;
        try {
            await recorder.flushForHandoff();
            if (recorderRef.current !== recorder) return;
            if (recorder.hasLostParts()) throw new Error("Your recording has not been saved.");
            setLostParts(false);
            setNetworkBlocked(false);
        } catch (error) { setLostParts(true); throw error; }
    }, []);
    const stopForTerminal = useCallback(async () => {
        try {
            await stopAndFlush();
            return true;
        } catch {
            return false;
        } finally {
            preparationRef.current += 1;
            streamRef.current?.getTracks().forEach(track => track.stop());
            streamRef.current = null;
            setStream(null);
            setActive(false);
            setPhase("idle");
        }
    }, [stopAndFlush]);
    const complete = useCallback(async () => {
        const recorder = recorderRef.current;
        recorderRef.current = null;
        setActive(false);
        await recorder?.discard();
    }, []);

    const select = (kind: "camera" | "microphone", id: string) => {
        if (kind === "camera") setCameraId(id); else setMicrophoneId(id);
        void prepare(needsCameraRef.current, kind === "camera" ? id : cameraId, kind === "microphone" ? id : microphoneId, true);
    };
    const setup: PreviewDevices = {
        devices, cameraId, microphoneId, speakerId, cameraEnabled, microphoneEnabled,
        canStart: (phase === "ready" || phase === "recording") && microphoneEnabled && (!needsCamera || cameraEnabled),
        select, selectSpeaker: setSpeakerId,
        toggleCamera: () => {
            if (recorderRef.current) return;
            const enabled = !cameraEnabled;
            streamRef.current?.getVideoTracks?.().forEach((track) => { track.enabled = enabled; });
            setCameraEnabled(enabled);
        },
        toggleMicrophone: () => {
            if (recorderRef.current) return;
            const enabled = !microphoneEnabled;
            streamRef.current?.getAudioTracks?.().forEach((track) => { track.enabled = enabled; });
            setMicrophoneEnabled(enabled);
        },
    };
    return { phase, networkBlocked, clearNetworkBlock, stopForTerminal, stream, active, lostParts, storageWarning, recovering, recoveryResult, prepare, begin, stopAndFlush, flushForHandoff, complete, release, setup };
}
