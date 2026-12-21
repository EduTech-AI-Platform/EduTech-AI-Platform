import {
  speakNarration,
  stopNarration,
} from "@/features/coursemanagement/utils/speech-tts.utils";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

describe("speech-tts.utils", () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  it("falls back to a timer when speechSynthesis is unavailable or muted", () => {
    const onEnd = vi.fn();
    const cancel = speakNarration("Hello learners", {
      muted: true,
      fallbackDurationMs: 1500,
      onEnd,
    });

    expect(onEnd).not.toHaveBeenCalled();
    vi.advanceTimersByTime(1500);
    expect(onEnd).toHaveBeenCalledTimes(1);
    cancel();
  });

  it("uses browser speechSynthesis when available and cancels cleanly", () => {
    const speakMock = vi.fn();
    const cancelMock = vi.fn();
    const getVoicesMock = vi.fn(() => [
      { lang: "en-US", name: "Microsoft Aria" } as SpeechSynthesisVoice,
    ]);

    class FakeUtterance {
      text: string;
      lang = "";
      rate = 1;
      voice: SpeechSynthesisVoice | null = null;
      onend: (() => void) | null = null;
      onerror: (() => void) | null = null;
      constructor(text: string) {
        this.text = text;
      }
    }

    vi.stubGlobal("SpeechSynthesisUtterance", FakeUtterance);
    vi.stubGlobal("speechSynthesis", {
      speak: speakMock,
      cancel: cancelMock,
      getVoices: getVoicesMock,
    });

    const onEnd = vi.fn();
    const stop = speakNarration("Testing microservice boundaries", {
      voiceId: "en-US-Aria",
      rate: 1.25,
      onEnd,
    });

    expect(speakMock).toHaveBeenCalledTimes(1);
    const spokenUtterance = speakMock.mock.calls[0][0] as FakeUtterance;
    expect(spokenUtterance.lang).toBe("en-US");
    expect(spokenUtterance.rate).toBe(1.25);

    spokenUtterance.onend?.();
    expect(onEnd).toHaveBeenCalledTimes(1);

    stop();
    stopNarration();
    expect(cancelMock).toHaveBeenCalled();
  });

  it("selects male or female browser voice for WaveNet voice IDs", () => {
    const speakMock = vi.fn();
    const getVoicesMock = vi.fn(() => [
      { lang: "vi-VN", name: "Microsoft HoaiMy Online (Natural) - Vietnamese (Vietnam)" } as SpeechSynthesisVoice,
      { lang: "vi-VN", name: "Microsoft NamMinh Online (Natural) - Vietnamese (Vietnam)" } as SpeechSynthesisVoice,
    ]);

    class FakeUtterance {
      text: string;
      lang = "";
      rate = 1;
      voice: SpeechSynthesisVoice | null = null;
      onend: (() => void) | null = null;
      onerror: (() => void) | null = null;
      constructor(text: string) {
        this.text = text;
      }
    }

    vi.stubGlobal("SpeechSynthesisUtterance", FakeUtterance);
    vi.stubGlobal("speechSynthesis", {
      speak: speakMock,
      cancel: vi.fn(),
      getVoices: getVoicesMock,
    });

    speakNarration("Xin chào", { voiceId: "vi-VN-Wavenet-B" });
    expect((speakMock.mock.calls[0][0] as FakeUtterance).voice?.name).toContain("NamMinh");

    speakNarration("Xin chào", { voiceId: "vi-VN-Wavenet-A" });
    expect((speakMock.mock.calls[1][0] as FakeUtterance).voice?.name).toContain("HoaiMy");
  });
});
