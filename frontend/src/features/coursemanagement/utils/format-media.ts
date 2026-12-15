import { TTS_VOICE_OPTIONS } from "../api/lesson-media.api";
import { copy } from "../components/video-studio/video-studio.copy";

export function formatDuration(seconds: number) {
  const whole = Number.isFinite(seconds) ? Math.max(0, Math.floor(seconds)) : 0;
  return `${Math.floor(whole / 60)}:${String(whole % 60).padStart(2, "0")}`;
}

export function formatRelativeTime(value: string, now = new Date()) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  const time = new Intl.DateTimeFormat("en-GB", { hour: "2-digit", minute: "2-digit" }).format(date);
  const yesterday = new Date(now);
  yesterday.setDate(now.getDate() - 1);
  if (date.toDateString() === now.toDateString()) return copy.today(time);
  if (date.toDateString() === yesterday.toDateString()) return copy.yesterday(time);
  return new Intl.DateTimeFormat("en", { dateStyle: "medium", timeStyle: "short" }).format(date);
}

export function voiceLabel(id?: string) {
  return TTS_VOICE_OPTIONS.find(voice => voice.id === id)?.label ?? copy.defaultVoice;
}
