export interface SpeakNarrationOptions {
  voiceId?: string;
  rate?: number;
  muted?: boolean;
  fallbackDurationMs?: number;
  onEnd?: () => void;
}

export function isSpeechSynthesisAvailable(): boolean {
  return (
    typeof window !== "undefined" &&
    "speechSynthesis" in window &&
    typeof window.SpeechSynthesisUtterance === "function"
  );
}

export function stopNarration(): void {
  if (
    typeof window !== "undefined" &&
    "speechSynthesis" in window &&
    typeof window.speechSynthesis.cancel === "function"
  ) {
    window.speechSynthesis.cancel();
  }
}

function resolveLangPrefix(voiceId?: string): string {
  if (!voiceId) return "en-US";
  if (voiceId.startsWith("vi-VN")) return "vi-VN";
  if (voiceId.startsWith("en-GB")) return "en-GB";
  return "en-US";
}

function selectVoice(
  voices: SpeechSynthesisVoice[],
  voiceId?: string,
): SpeechSynthesisVoice | undefined {
  if (!voices.length) return undefined;
  const langPrefix = resolveLangPrefix(voiceId);
  const exactLang = voices.filter((voice) =>
    voice.lang.toLowerCase().startsWith(langPrefix.toLowerCase()),
  );
  if (exactLang.length === 0) {
    const baseLang = langPrefix.split("-")[0];
    return voices.find((voice) =>
      voice.lang.toLowerCase().startsWith(baseLang),
    );
  }
  if (voiceId?.includes("Guy") && exactLang.length > 1) {
    return exactLang.find((v) => /guy|david|male/i.test(v.name)) ?? exactLang[0];
  }
  return exactLang[0];
}

export function speakNarration(
  text: string,
  options: SpeakNarrationOptions = {},
): () => void {
  const {
    voiceId = "en-US-Aria",
    rate = 1,
    muted = false,
    fallbackDurationMs = 3800,
    onEnd,
  } = options;

  let cancelled = false;
  let timerId: ReturnType<typeof setTimeout> | null = null;

  const finish = () => {
    if (!cancelled) {
      onEnd?.();
    }
  };

  if (muted || !isSpeechSynthesisAvailable() || !text.trim()) {
    timerId = setTimeout(finish, Math.max(1200, Math.round(fallbackDurationMs / rate)));
    return () => {
      cancelled = true;
      if (timerId !== null) clearTimeout(timerId);
    };
  }

  stopNarration();

  const utterance = new window.SpeechSynthesisUtterance(text);
  utterance.lang = resolveLangPrefix(voiceId);
  utterance.rate = rate;

  const voices =
    typeof window.speechSynthesis.getVoices === "function"
      ? window.speechSynthesis.getVoices()
      : [];
  const chosenVoice = selectVoice(voices, voiceId);
  if (chosenVoice) {
    utterance.voice = chosenVoice;
  }

  let finished = false;
  const completeOnce = () => {
    if (finished || cancelled) return;
    finished = true;
    if (timerId !== null) clearTimeout(timerId);
    finish();
  };

  utterance.onend = completeOnce;
  utterance.onerror = completeOnce;

  // Guard in case browser speechSynthesis stalls or fires neither onend nor onerror
  const wordCount = text.trim().split(/\s+/).length;
  const maxWaitMs = Math.max(fallbackDurationMs, Math.round((wordCount * 550) / rate) + 1500);
  timerId = setTimeout(completeOnce, maxWaitMs);

  window.speechSynthesis.speak(utterance);

  return () => {
    cancelled = true;
    if (timerId !== null) clearTimeout(timerId);
    stopNarration();
  };
}
