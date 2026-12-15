import { TTS_VOICE_OPTIONS } from "../../../api/lesson-media.api";
import { speakNarration } from "../../../utils/speech-tts.utils";
import { Button } from "@/shared/components/ui/button";
import { Play, Square } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { copy } from "../video-studio.copy";

export function VoiceSelect({ value, onChange, automatic = false, sampleVoiceId }: {
  value?: string;
  onChange: (voice?: string) => void;
  automatic?: boolean;
  sampleVoiceId?: string;
}) {
  const [playing, setPlaying] = useState(false);
  const cancel = useRef<(() => void) | null>(null);
  useEffect(() => () => { cancel.current?.(); }, []);
  const voiceId = value || sampleVoiceId || TTS_VOICE_OPTIONS[0].id;
  const recognized = TTS_VOICE_OPTIONS.some(voice => voice.id === value);
  const stop = () => { cancel.current?.(); cancel.current = null; setPlaying(false); };
  return (
    <div className="flex flex-wrap items-end gap-3">
      <label className="min-w-0 space-y-1.5 text-sm font-medium text-slate-700">
        <span className="block">{copy.voice}</span>
        <select className="h-9 w-full rounded-md border border-slate-200 px-2" value={value ?? ""}
          onChange={event => { stop(); onChange(event.target.value || undefined); }}>
          {automatic && <option value="">{copy.autoVoice}</option>}
          {value && !recognized && <option value={value}>{copy.defaultVoice}</option>}
          {TTS_VOICE_OPTIONS.map(voice => <option key={voice.id} value={voice.id}>{voice.label}</option>)}
        </select>
      </label>
      <Button type="button" variant="outline" size="icon" aria-label={playing ? copy.stopVoice : copy.previewVoice}
        onClick={() => {
          if (playing) { stop(); return; }
          setPlaying(true);
          cancel.current = speakNarration(voiceId.startsWith("vi-") ? copy.vietnameseVoiceSample : copy.voiceSample,
            { voiceId, rate: 1, onEnd: () => setPlaying(false) });
        }}>
        {playing ? <Square aria-hidden /> : <Play aria-hidden />}
      </Button>
    </div>
  );
}
