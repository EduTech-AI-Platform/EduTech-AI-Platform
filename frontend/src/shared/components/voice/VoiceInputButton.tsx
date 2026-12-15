import { useSpeechToText, type VoiceLang } from "@/shared/hooks/useSpeechToText";
import { Button } from "@/shared/components/ui/button";
import { cn } from "@/shared/lib/utils";
import { Mic, MicOff } from "lucide-react";
import { useEffect } from "react";

export interface VoiceInputButtonProps {
  onTranscript: (finalChunk: string) => void;
  onInterimChange?: (interim: string) => void;
  lang?: VoiceLang;
  disabled?: boolean;
  label?: string;
  size?: "sm" | "icon";
  className?: string;
}

export function VoiceInputButton({
  onTranscript,
  onInterimChange,
  lang = "vi-VN",
  disabled = false,
  label = "Voice input",
  size = "icon",
  className,
}: VoiceInputButtonProps) {
  const speech = useSpeechToText({
    initialLang: lang,
    continuous: false,
    interimResults: true,
    onFinalChunk: onTranscript,
    onSessionEnd: () => onInterimChange?.(""),
  });
  const isListening = speech.status === "listening";
  const isUnavailable = !speech.isSupported;

  useEffect(() => {
    onInterimChange?.(speech.interimTranscript);
  }, [onInterimChange, speech.interimTranscript]);

  const actionLabel = isListening ? "Stop" : "Start";
  const accessibleLabel = isUnavailable
    ? `${label} unavailable: voice input unsupported`
    : `${actionLabel} ${label.toLowerCase()}`;

  return (
    <div className={cn("inline-flex items-center gap-1", className)}>
      <Button
        type="button"
        variant="outline"
        size={size}
        aria-label={accessibleLabel}
        aria-pressed={isListening}
        title={isUnavailable ? "Voice input is unsupported in this browser" : isListening ? "Stop listening" : label}
        disabled={disabled || isUnavailable}
        onClick={() => {
          if (isListening) speech.stop();
          else speech.start();
        }}
      >
        {isListening ? <MicOff aria-hidden="true" /> : <Mic aria-hidden="true" />}
        {size === "sm" ? <span>{isListening ? "Listening…" : label}</span> : null}
      </Button>
      {isListening ? <span className="sr-only" aria-live="polite">Listening…</span> : null}
      {speech.error ? <p role="alert" className="max-w-56 text-xs text-destructive">{speech.error.message}</p> : null}
    </div>
  );
}
