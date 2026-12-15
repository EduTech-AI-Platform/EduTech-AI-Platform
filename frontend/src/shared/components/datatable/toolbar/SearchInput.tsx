import { useState, useEffect } from "react";
import { TooltipWrapper } from "@/shared/components/datatable/common/TooltipWrapper";
import { VoiceInputButton } from "@/shared/components/voice/VoiceInputButton";
import type { VoiceLang } from "@/shared/hooks/useSpeechToText";
import { Input } from "@/shared/components/ui/input";
import { cn } from "@/shared/lib/utils";
import { Search, X } from "lucide-react";

interface SearchInputProps {
  search: string;
  onSearchChange: (value: string) => void;
  placeholder?: string;
  className?: string;
  debounceMs?: number;
  voiceEnabled?: boolean;
  voiceLang?: VoiceLang;
}

export function SearchInput({
  search,
  onSearchChange,
  placeholder = "Search...",
  className,
  debounceMs = 1000,
  voiceEnabled = false,
  voiceLang = "vi-VN",
}: SearchInputProps) {
  const [localSearch, setLocalSearch] = useState(search || "");
  const [interimDraft, setInterimDraft] = useState("");

  useEffect(() => {
    setLocalSearch(search || "");
  }, [search]);

  useEffect(() => {
    const handler = setTimeout(() => {
      if (localSearch !== (search || "")) {
        onSearchChange(localSearch);
      }
    }, debounceMs);

    return () => {
      clearTimeout(handler);
    };
  }, [localSearch, search, onSearchChange, debounceMs]);

  const handleClear = () => {
    setLocalSearch("");
    setInterimDraft("");
    onSearchChange("");
  };

  const hasText = Boolean(localSearch || interimDraft);
  const inputPadding = voiceEnabled ? (hasText ? "pr-20" : "pr-12") : "pr-8";

  return (
    <div className={cn("relative w-full lg:w-[420px]", className)}>
      <Search
        size={16}
        className="absolute text-gray-500 top-1/2 -translate-y-1/2 left-2"
      />
      <Input
        placeholder={placeholder}
        className={cn("pl-8 w-full", inputPadding)}
        value={interimDraft || localSearch}
        onChange={(event) => {
          setInterimDraft("");
          setLocalSearch(event.target.value);
        }}
        onKeyDown={(event) => {
          if (event.key === "Enter") onSearchChange(localSearch);
        }}
      />
      {hasText && (
        <TooltipWrapper content="Clear search">
          <button
            type="button"
            aria-label="Clear search"
            onClick={handleClear}
            className={cn(
              "absolute top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground transition-colors",
              voiceEnabled ? "right-11" : "right-2",
            )}
          >
            <X size={14} />
          </button>
        </TooltipWrapper>
      )}
      {voiceEnabled ? (
        <VoiceInputButton
          label="Voice search"
          lang={voiceLang}
          onInterimChange={setInterimDraft}
          onTranscript={(transcript) => {
            setInterimDraft("");
            setLocalSearch(transcript.trim());
          }}
          className="absolute right-1 top-1/2 -translate-y-1/2"
        />
      ) : null}
    </div>
  );
}
