import { useCallback, useEffect, useRef, useState } from "react";

export type VoiceLang = "vi-VN" | "en-US";
export type SpeechStatus = "idle" | "listening" | "error" | "unsupported";
export type SpeechErrorCode =
  | "not-allowed"
  | "no-speech"
  | "network"
  | "audio-capture"
  | "aborted"
  | "unsupported"
  | "unknown";

export interface SpeechError {
  code: SpeechErrorCode;
  message: string;
}

interface BrowserSpeechResult {
  isFinal: boolean;
  readonly 0: { transcript: string };
}

interface BrowserSpeechResultList {
  readonly length: number;
  readonly [index: number]: BrowserSpeechResult;
}

interface BrowserSpeechRecognitionEvent {
  resultIndex: number;
  results: BrowserSpeechResultList;
}

interface BrowserSpeechRecognitionErrorEvent {
  error: string;
}

interface BrowserSpeechRecognition {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  maxAlternatives: number;
  onresult: ((event: BrowserSpeechRecognitionEvent) => void) | null;
  onerror: ((event: BrowserSpeechRecognitionErrorEvent) => void) | null;
  onend: (() => void) | null;
  start(): void;
  stop(): void;
  abort(): void;
}

type SpeechRecognitionConstructor = new () => BrowserSpeechRecognition;

declare global {
  interface Window {
    SpeechRecognition?: SpeechRecognitionConstructor;
    webkitSpeechRecognition?: SpeechRecognitionConstructor;
  }
}

export interface UseSpeechToTextOptions {
  initialLang?: VoiceLang;
  continuous?: boolean;
  interimResults?: boolean;
  onFinalChunk?: (chunk: string) => void;
  onSessionEnd?: () => void;
}

export interface UseSpeechToTextReturn {
  isSupported: boolean;
  status: SpeechStatus;
  lang: VoiceLang;
  interimTranscript: string;
  finalTranscript: string;
  error: SpeechError | null;
  start: () => void;
  stop: () => void;
  reset: () => void;
  setLang: (lang: VoiceLang) => void;
}

const ERROR_MESSAGES: Record<SpeechErrorCode, string> = {
  "not-allowed": "Microphone access was denied. Allow microphone access in your browser and try again.",
  "no-speech": "No speech was detected. Try again when you are ready.",
  network: "Speech recognition could not connect. Check your connection and try again.",
  "audio-capture": "No microphone was found. Connect a microphone and try again.",
  aborted: "Speech recognition stopped.",
  unsupported: "Voice input is not supported by this browser.",
  unknown: "Speech recognition failed. Please try again.",
};

function getConstructor(): SpeechRecognitionConstructor | undefined {
  if (typeof window === "undefined") return undefined;
  return window.SpeechRecognition ?? window.webkitSpeechRecognition;
}

function normalizeError(code: string): SpeechError {
  const mappedCode: SpeechErrorCode =
    code === "service-not-allowed" || code === "not-allowed"
      ? "not-allowed"
      : code === "no-speech" || code === "network" || code === "audio-capture" || code === "aborted"
        ? code
        : "unknown";
  return { code: mappedCode, message: ERROR_MESSAGES[mappedCode] };
}

export function useSpeechToText(options: UseSpeechToTextOptions = {}): UseSpeechToTextReturn {
  const {
    initialLang = "vi-VN",
    continuous = false,
    interimResults = true,
    onFinalChunk,
    onSessionEnd,
  } = options;
  const [isSupported] = useState(() => !!getConstructor());
  const [status, setStatus] = useState<SpeechStatus>(isSupported ? "idle" : "unsupported");
  const [lang, setLangState] = useState<VoiceLang>(initialLang);
  const [interimTranscript, setInterimTranscript] = useState("");
  const [finalTranscript, setFinalTranscript] = useState("");
  const [error, setError] = useState<SpeechError | null>(null);
  const recognitionRef = useRef<BrowserSpeechRecognition | null>(null);
  const finalResultsRef = useRef<string[]>([]);
  const listeningRef = useRef(false);
  const stopRequestedRef = useRef(false);
  const errorRef = useRef<SpeechError | null>(null);
  const onFinalChunkRef = useRef(onFinalChunk);
  const onSessionEndRef = useRef(onSessionEnd);

  useEffect(() => {
    onFinalChunkRef.current = onFinalChunk;
    onSessionEndRef.current = onSessionEnd;
  }, [onFinalChunk, onSessionEnd]);

  const reset = useCallback(() => {
    finalResultsRef.current = [];
    setFinalTranscript("");
    setInterimTranscript("");
    setError(null);
    errorRef.current = null;
  }, []);

  const start = useCallback(() => {
    if (!isSupported) {
      const unsupported = { code: "unsupported" as const, message: ERROR_MESSAGES.unsupported };
      errorRef.current = unsupported;
      setError(unsupported);
      setStatus("unsupported");
      return;
    }
    if (listeningRef.current) return;

    const Recognition = getConstructor();
    if (!Recognition) return;
    reset();
    stopRequestedRef.current = false;

    try {
      const recognition = new Recognition();
      recognition.lang = lang;
      recognition.continuous = continuous;
      recognition.interimResults = interimResults;
      recognition.maxAlternatives = 1;
      recognition.onresult = (event) => {
        const interimParts: string[] = [];
        const newFinalChunks: string[] = [];
        for (let index = event.resultIndex; index < event.results.length; index += 1) {
          const item = event.results[index];
          const transcript = item[0]?.transcript.trim();
          if (!transcript) continue;
          if (item.isFinal) {
            const isNewResult = finalResultsRef.current[index] === undefined;
            finalResultsRef.current[index] = transcript;
            if (isNewResult) newFinalChunks.push(transcript);
          } else {
            interimParts.push(transcript);
          }
        }
        setFinalTranscript(finalResultsRef.current.filter(Boolean).join(" ").trim());
        setInterimTranscript(interimParts.join(" ").trim());
        for (const chunk of newFinalChunks) onFinalChunkRef.current?.(chunk);
      };
      recognition.onerror = (event) => {
        if (event.error === "aborted" && stopRequestedRef.current) return;
        const nextError = normalizeError(event.error);
        errorRef.current = nextError;
        setError(nextError);
        setStatus("error");
        listeningRef.current = false;
      };
      recognition.onend = () => {
        listeningRef.current = false;
        setInterimTranscript("");
        if (!errorRef.current) setStatus("idle");
        onSessionEndRef.current?.();
        if (recognitionRef.current === recognition) recognitionRef.current = null;
      };
      recognitionRef.current = recognition;
      listeningRef.current = true;
      setStatus("listening");
      recognition.start();
    } catch {
      listeningRef.current = false;
      const nextError = normalizeError("unknown");
      errorRef.current = nextError;
      setError(nextError);
      setStatus("error");
    }
  }, [continuous, interimResults, isSupported, lang, reset]);

  const stop = useCallback(() => {
    if (!recognitionRef.current || !listeningRef.current) return;
    stopRequestedRef.current = true;
    try {
      recognitionRef.current.stop();
    } catch {
      listeningRef.current = false;
      setStatus("idle");
    }
  }, []);

  const setLang = useCallback((nextLang: VoiceLang) => {
    setLangState(nextLang);
    if (recognitionRef.current && listeningRef.current) recognitionRef.current.lang = nextLang;
  }, []);

  useEffect(() => () => {
    const recognition = recognitionRef.current;
    if (recognition && listeningRef.current) {
      recognition.onresult = null;
      recognition.onerror = null;
      recognition.onend = null;
      try {
        recognition.abort();
      } catch {
        // The browser may already have ended recognition.
      }
    }
    listeningRef.current = false;
    recognitionRef.current = null;
  }, []);

  return {
    isSupported,
    status,
    lang,
    interimTranscript,
    finalTranscript,
    error,
    start,
    stop,
    reset,
    setLang,
  };
}
