import { resolveVoiceOption, TTS_VOICE_OPTIONS } from "../../../api/lesson-media.api";
import type { VoiceGender } from "../../../types/lesson-media.types";
import { speakNarration } from "../../../utils/speech-tts.utils";
import { Button } from "@/shared/components/ui/button";
import { cn } from "@/shared/lib/utils";
import { Play, Square } from "lucide-react";
import { useEffect, useId, useRef, useState } from "react";
import { copy } from "../video-studio.copy";

export function VoiceSelect({
  value,
  onChange,
  automatic = false,
  sampleVoiceId,
  gender,
  onGenderChange,
  showGenderToggle = true,
}: {
  value?: string;
  onChange: (voice?: string) => void;
  automatic?: boolean;
  sampleVoiceId?: string;
  gender?: VoiceGender;
  onGenderChange?: (gender?: VoiceGender) => void;
  showGenderToggle?: boolean;
}) {
  const groupId = useId();
  const [playing, setPlaying] = useState(false);
  const [internalGender, setInternalGender] = useState<VoiceGender | undefined>();
  const cancel = useRef<(() => void) | null>(null);
  useEffect(() => () => { cancel.current?.(); }, []);

  const activeGender = gender !== undefined || onGenderChange ? gender : internalGender;
  const filteredVoices = activeGender
    ? TTS_VOICE_OPTIONS.filter(voice => voice.gender === activeGender)
    : TTS_VOICE_OPTIONS;
  const voiceId = value || sampleVoiceId || filteredVoices[0]?.id || TTS_VOICE_OPTIONS[0].id;
  const selectedOption = TTS_VOICE_OPTIONS.find(voice => voice.id === voiceId);
  const recognized = filteredVoices.some(voice => voice.id === value);
  const stop = () => { cancel.current?.(); cancel.current = null; setPlaying(false); };

  const handleGenderSelect = (nextGender?: VoiceGender) => {
    stop();
    if (onGenderChange) {
      onGenderChange(nextGender);
    } else {
      setInternalGender(nextGender);
    }
    if (nextGender && value) {
      const current = TTS_VOICE_OPTIONS.find(voice => voice.id === value);
      if (current && current.gender !== nextGender) {
        onChange(resolveVoiceOption(current.languageCode, nextGender).id);
      }
    }
  };

  return (
    <div className="space-y-2">
      {showGenderToggle && (
        <fieldset className="space-y-1.5">
          <legend className="text-sm font-medium text-slate-700">{copy.voiceGender}</legend>
          <div className="flex flex-wrap gap-2">
            {([
              [undefined, copy.voiceGenderAll],
              ["FEMALE", copy.voiceFemale],
              ["MALE", copy.voiceMale],
            ] as const).map(([optionGender, label]) => (
              <label
                key={optionGender ?? "ALL"}
                className={cn(
                  "relative inline-flex cursor-pointer items-center overflow-hidden rounded-full border px-3 py-1 text-xs font-medium focus-within:ring-2 focus-within:ring-blue-700",
                  activeGender === optionGender
                    ? "border-blue-700 bg-blue-50 text-blue-800"
                    : "border-slate-200 text-slate-700",
                )}
              >
                <input
                  className="sr-only inset-0"
                  type="radio"
                  name={`${groupId}-gender`}
                  checked={activeGender === optionGender}
                  onChange={() => handleGenderSelect(optionGender)}
                />
                {label}
              </label>
            ))}
          </div>
        </fieldset>
      )}
      <div className="flex flex-wrap items-end gap-3">
        <label className="min-w-0 flex-1 space-y-1.5 text-sm font-medium text-slate-700">
          <span className="block">{copy.voice}</span>
          <select className="h-9 w-full rounded-md border border-slate-200 px-2" value={value ?? ""}
            onChange={event => { stop(); onChange(event.target.value || undefined); }}>
            {automatic && <option value="">{copy.autoVoice}</option>}
            {value && !recognized && <option value={value}>{copy.defaultVoice}</option>}
            {filteredVoices.map(voice => <option key={voice.id} value={voice.id}>{voice.label}</option>)}
          </select>
        </label>
        <Button type="button" variant="outline" size="icon" aria-label={playing ? copy.stopVoice : copy.previewVoice}
          onClick={() => {
            if (playing) { stop(); return; }
            setPlaying(true);
            cancel.current = speakNarration(voiceId.startsWith("vi-") ? copy.vietnameseVoiceSample : copy.voiceSample,
              { voiceId, gender: selectedOption?.gender ?? activeGender, rate: 1, onEnd: () => setPlaying(false) });
          }}>
          {playing ? <Square aria-hidden /> : <Play aria-hidden />}
        </Button>
      </div>
    </div>
  );
}
