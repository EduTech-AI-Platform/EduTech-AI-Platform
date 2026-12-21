import type { VoiceLang } from "@/shared/hooks/useSpeechToText";

export type VoiceCommand = "next" | "skip" | "back" | "retry" | "finish";

const COMMANDS: Record<VoiceLang, Record<string, VoiceCommand>> = {
  "vi-VN": {
    "tiếp theo": "next",
    "bỏ qua": "skip",
    "quay lại": "back",
    "nói lại": "retry",
    "kết thúc": "finish",
  },
  "en-US": {
    next: "next",
    skip: "skip",
    back: "back",
    retry: "retry",
    finish: "finish",
  },
};

function normalizeUtterance(utterance: string): string {
  return utterance
    .trim()
    .toLocaleLowerCase()
    .replace(/^[.,!?;:]+|[.,!?;:]+$/g, "")
    .replace(/\s+/g, " ");
}

export function parseVoiceCommand(utterance: string, lang: VoiceLang): VoiceCommand | null {
  const commands = COMMANDS[lang];
  const phrase = normalizeUtterance(utterance);
  return Object.hasOwn(commands, phrase) ? commands[phrase] : null;
}
