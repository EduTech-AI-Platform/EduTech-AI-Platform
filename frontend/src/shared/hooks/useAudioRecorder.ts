import { useCallback, useEffect, useRef, useState } from "react";

export type AudioRecorderStatus = "idle" | "recording" | "stopped" | "error" | "unsupported";
export type AudioRecorderErrorCode =
  | "unsupported"
  | "not-allowed"
  | "no-microphone"
  | "size-limit"
  | "recording-failed";

export interface AudioRecorderError {
  code: AudioRecorderErrorCode;
  message: string;
}

export interface UseAudioRecorderOptions {
  maxDurationSeconds?: number;
  maxBytes?: number;
  onRecordingComplete?: (blob: Blob, durationSeconds: number) => void;
}

export interface UseAudioRecorderReturn {
  isSupported: boolean;
  status: AudioRecorderStatus;
  elapsedSeconds: number;
  maxDurationSeconds: number;
  audioBlob: Blob | null;
  mimeType: string;
  error: AudioRecorderError | null;
  startRecording: () => Promise<void>;
  stopRecording: () => void;
  clearRecording: () => void;
}

const MAX_DURATION_SECONDS = 120;
const MAX_BYTES = 5 * 1024 * 1024;
const CHUNK_INTERVAL_MS = 1000;
const STOP_MARGIN_MS = 100;
const MIME_PREFERENCES = ["audio/webm;codecs=opus", "audio/webm", "audio/mp4", "audio/ogg;codecs=opus"];
const ACCEPTED_MIME_TYPES = new Set(["audio/webm", "audio/mp4", "audio/ogg", "audio/mpeg", "audio/wav"]);

const ERROR_MESSAGES: Record<AudioRecorderErrorCode, string> = {
  unsupported: "Audio recording is unavailable in this browser.",
  "not-allowed": "Microphone access was denied. Allow access to record audio.",
  "no-microphone": "No microphone was found.",
  "size-limit": "Recording exceeded the 5 MB limit. Try a shorter summary.",
  "recording-failed": "Audio recording failed. Try recording again.",
};

interface RecordingSession {
  stream?: MediaStream;
  recorder?: MediaRecorder;
  elapsedTimer?: number;
  deadlineTimer?: number;
  stoppedAt?: number;
  deadlineAt?: number;
  chunks: Blob[];
  bytes: number;
}

function boundedLimit(requested: number | undefined, maximum: number): number {
  return requested !== undefined && requested > 0 ? Math.min(requested, maximum) : maximum;
}

function releaseTracks(stream: MediaStream): void {
  for (const track of stream.getTracks()) track.stop();
}

function releaseSessionStream(session: RecordingSession): void {
  const stream = session.stream;
  session.stream = undefined;
  if (stream) releaseTracks(stream);
}

function clearTimers(session: RecordingSession): void {
  window.clearInterval(session.elapsedTimer);
  window.clearTimeout(session.deadlineTimer);
}

function disposeSession(session: RecordingSession): void {
  clearTimers(session);
  const recorder = session.recorder;
  if (recorder) {
    recorder.ondataavailable = null;
    recorder.onerror = null;
    recorder.onstop = null;
  }
  session.chunks = [];
  try {
    if (recorder && recorder.state !== "inactive") recorder.stop();
  } catch {
    // The stream still needs to be released if the recorder has already failed.
  } finally {
    releaseSessionStream(session);
  }
}

function microphoneErrorCode(error: unknown): AudioRecorderErrorCode {
  const name = typeof error === "object" && error && "name" in error ? error.name : undefined;
  if (name === "NotAllowedError" || name === "SecurityError") return "not-allowed";
  if (name === "NotFoundError") return "no-microphone";
  return "recording-failed";
}

export function useAudioRecorder(options: UseAudioRecorderOptions = {}): UseAudioRecorderReturn {
  const isSupported = typeof window !== "undefined" &&
    typeof window.MediaRecorder === "function" &&
    typeof window.navigator?.mediaDevices?.getUserMedia === "function";
  const maxDurationSeconds = boundedLimit(options.maxDurationSeconds, MAX_DURATION_SECONDS);
  const maxBytes = boundedLimit(options.maxBytes, MAX_BYTES);
  const { onRecordingComplete } = options;
  const idleStatus = isSupported ? "idle" : "unsupported";

  const [status, setStatus] = useState<AudioRecorderStatus>(idleStatus);
  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  const [audioBlob, setAudioBlob] = useState<Blob | null>(null);
  const [mimeType, setMimeType] = useState("");
  const [error, setError] = useState<AudioRecorderError | null>(null);
  const activeSession = useRef<RecordingSession | null>(null);
  const mounted = useRef(false);

  const cancelSession = useCallback(() => {
    const session = activeSession.current;
    activeSession.current = null;
    if (session) disposeSession(session);
  }, []);

  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
      cancelSession();
    };
  }, [cancelSession]);

  const fail = useCallback((code: AudioRecorderErrorCode) => {
    cancelSession();
    setAudioBlob(null);
    setMimeType("");
    setError({ code, message: ERROR_MESSAGES[code] });
    setStatus(code === "unsupported" ? "unsupported" : "error");
  }, [cancelSession]);

  const clearRecording = useCallback(() => {
    cancelSession();
    setElapsedSeconds(0);
    setAudioBlob(null);
    setMimeType("");
    setError(null);
    setStatus(idleStatus);
  }, [cancelSession, idleStatus]);

  const stopRecording = useCallback(() => {
    const session = activeSession.current;
    if (!session || session.stoppedAt !== undefined) return;
    if (!session.recorder) {
      cancelSession();
      return;
    }
    clearTimers(session);
    try {
      if (session.recorder.state !== "inactive") session.recorder.stop();
      session.stoppedAt = performance.now();
      if (session.deadlineAt !== undefined && session.stoppedAt > session.deadlineAt) {
        fail("recording-failed");
      }
    } catch {
      fail("recording-failed");
    } finally {
      releaseSessionStream(session);
    }
  }, [cancelSession, fail]);

  const startRecording = useCallback(async () => {
    if (!mounted.current || activeSession.current) return;
    if (!isSupported) {
      fail("unsupported");
      return;
    }

    clearRecording();
    const session: RecordingSession = { chunks: [], bytes: 0 };
    activeSession.current = session;
    let stream: MediaStream;
    try {
      stream = await window.navigator.mediaDevices.getUserMedia({ audio: true });
    } catch (cause) {
      if (activeSession.current === session) fail(microphoneErrorCode(cause));
      return;
    }

    if (activeSession.current !== session) {
      releaseTracks(stream);
      return;
    }
    session.stream = stream;

    try {
      const Recorder = window.MediaRecorder;
      const preferredMimeType = MIME_PREFERENCES.find((type) => Recorder.isTypeSupported?.(type));
      const recorder = preferredMimeType
        ? new Recorder(stream, { mimeType: preferredMimeType })
        : new Recorder(stream);
      session.recorder = recorder;

      const startedAt = performance.now();
      const durationLimitMs = maxDurationSeconds * 1000;
      const deadlineAt = startedAt + durationLimitMs;
      session.deadlineAt = deadlineAt;
      recorder.ondataavailable = ({ data }) => {
        if (activeSession.current !== session || data.size === 0) return;
        session.bytes += data.size;
        if (session.bytes > maxBytes) {
          fail("size-limit");
          return;
        }
        session.chunks.push(data);
      };
      recorder.onerror = () => {
        if (activeSession.current === session) fail("recording-failed");
      };
      recorder.onstop = () => {
        if (activeSession.current !== session) return;
        const chunkMimeType = session.chunks.find((chunk) => chunk.type)?.type;
        const type = recorder.mimeType || chunkMimeType || preferredMimeType || "";
        const baseMimeType = type.split(";")[0].trim().toLowerCase();
        const stoppedAt = session.stoppedAt ?? performance.now();
        if (stoppedAt > deadlineAt || !session.bytes || !ACCEPTED_MIME_TYPES.has(baseMimeType)) {
          fail("recording-failed");
          return;
        }
        const blob = new Blob(session.chunks, { type: baseMimeType });
        const duration = (stoppedAt - startedAt) / 1000;
        cancelSession();
        setAudioBlob(blob);
        setMimeType(baseMimeType);
        setElapsedSeconds(Math.floor(duration));
        setStatus("stopped");
        onRecordingComplete?.(blob, duration);
      };

      recorder.start(CHUNK_INTERVAL_MS);
      setMimeType(recorder.mimeType || preferredMimeType || "");
      setStatus("recording");
      session.elapsedTimer = window.setInterval(() => {
        setElapsedSeconds(Math.min(Math.floor(maxDurationSeconds), Math.floor((performance.now() - startedAt) / 1000)));
      }, CHUNK_INTERVAL_MS);
      // Leave room for ordinary timer delays while enforcing the actual deadline on stop.
      const stopMarginMs = Math.min(STOP_MARGIN_MS, durationLimitMs * 0.05);
      const stopDelayMs = Math.max(0, deadlineAt - performance.now() - stopMarginMs);
      session.deadlineTimer = window.setTimeout(stopRecording, stopDelayMs);
    } catch {
      if (activeSession.current === session) fail("recording-failed");
    }
  }, [cancelSession, clearRecording, fail, isSupported, maxBytes, maxDurationSeconds, onRecordingComplete, stopRecording]);

  return {
    isSupported, status, elapsedSeconds, maxDurationSeconds, audioBlob, mimeType, error,
    startRecording, stopRecording, clearRecording,
  };
}
