import { act, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { SearchInput } from "./SearchInput";

class MockSpeechRecognition {
  static instance: MockSpeechRecognition;
  lang = "";
  continuous = false;
  interimResults = false;
  maxAlternatives = 0;
  onresult: ((event: { resultIndex: number; results: Array<{ isFinal: boolean; 0: { transcript: string } }> }) => void) | null = null;
  onerror: ((event: { error: string }) => void) | null = null;
  onend: (() => void) | null = null;
  start = vi.fn();
  stop = vi.fn();
  abort = vi.fn();
  constructor() { MockSpeechRecognition.instance = this; }
}

function installSpeechRecognition() {
  Object.defineProperty(window, "SpeechRecognition", { configurable: true, value: MockSpeechRecognition });
}

function emitSpeech(transcript: string, isFinal: boolean) {
  act(() => MockSpeechRecognition.instance.onresult?.({
    resultIndex: 0,
    results: [{ isFinal, 0: { transcript } }],
  }));
}

afterEach(() => {
  vi.useRealTimers();
  Reflect.deleteProperty(window, "SpeechRecognition");
  Reflect.deleteProperty(window, "webkitSpeechRecognition");
});

describe("SearchInput voice mode", () => {
  it("does not render the microphone by default", () => {
    render(<SearchInput search="" onSearchChange={() => undefined} />);
    expect(screen.queryByRole("button", { name: /voice search/i })).not.toBeInTheDocument();
  });

  it("previews interim speech but only searches after finalized speech and debounce", () => {
    vi.useFakeTimers();
    installSpeechRecognition();
    const onSearchChange = vi.fn();
    render(<SearchInput search="" onSearchChange={onSearchChange} voiceEnabled debounceMs={200} />);
    fireEvent.click(screen.getByRole("button", { name: /start voice search/i }));

    emitSpeech("Nguyễn", false);
    expect(screen.getByRole("textbox")).toHaveValue("Nguyễn");
    act(() => vi.advanceTimersByTime(250));
    expect(onSearchChange).not.toHaveBeenCalled();

    emitSpeech("Nguyễn Văn An", true);
    expect(screen.getByRole("textbox")).toHaveValue("Nguyễn Văn An");
    act(() => vi.advanceTimersByTime(250));
    expect(onSearchChange).toHaveBeenCalledExactlyOnceWith("Nguyễn Văn An");
  });
});
