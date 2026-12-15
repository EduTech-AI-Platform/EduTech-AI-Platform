import { act, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { VoiceInputButton } from "./VoiceInputButton";
import { insertDictatedText } from "./text-insert.utils";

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

function emitSpeech(transcript: string, isFinal: boolean) {
  act(() => MockSpeechRecognition.instance.onresult?.({
    resultIndex: 0,
    results: [{ isFinal, 0: { transcript } }],
  }));
}

function installSpeechRecognition() {
  Object.defineProperty(window, "SpeechRecognition", { configurable: true, value: MockSpeechRecognition });
}

afterEach(() => {
  Reflect.deleteProperty(window, "SpeechRecognition");
  Reflect.deleteProperty(window, "webkitSpeechRecognition");
});

describe("voice input button", () => {
  it("inserts at the cursor or appends with spacing without overwriting existing text", () => {
    expect(insertDictatedText("Java instructor", "Spring Boot", { start: 4, end: 4 }, "cursor"))
      .toEqual({ value: "Java Spring Boot instructor", nextCursor: 16 });
    expect(insertDictatedText("123 Le Loi", "District 1", null, "append"))
      .toEqual({ value: "123 Le Loi District 1", nextCursor: 21 });
    expect(insertDictatedText("", "  Hello  ", null, "append"))
      .toEqual({ value: "Hello", nextCursor: 5 });
  });

  it("toggles listening state and emits only finalized speech", () => {
    installSpeechRecognition();
    const onTranscript = vi.fn();
    const onInterimChange = vi.fn();
    render(<VoiceInputButton onTranscript={onTranscript} onInterimChange={onInterimChange} />);

    fireEvent.click(screen.getByRole("button", { name: /start voice input/i }));
    expect(screen.getByText(/listening/i)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /stop voice input/i })).toHaveAttribute("aria-pressed", "true");

    emitSpeech("Nguyễn", false);
    expect(onInterimChange).toHaveBeenLastCalledWith("Nguyễn");
    expect(onTranscript).not.toHaveBeenCalled();

    emitSpeech("Nguyễn Văn An", true);
    expect(onTranscript).toHaveBeenCalledExactlyOnceWith("Nguyễn Văn An");
    fireEvent.click(screen.getByRole("button", { name: /stop voice input/i }));
    expect(MockSpeechRecognition.instance.stop).toHaveBeenCalledOnce();
  });

  it("disables the control with an unsupported-browser message", () => {
    render(<VoiceInputButton onTranscript={() => undefined} />);
    expect(screen.getByRole("button", { name: /voice input.*unsupported/i })).toBeDisabled();
  });

  it("shows microphone permission denial as an alert", () => {
    installSpeechRecognition();
    render(<VoiceInputButton onTranscript={() => undefined} />);
    fireEvent.click(screen.getByRole("button", { name: /start voice input/i }));
    act(() => MockSpeechRecognition.instance.onerror?.({ error: "not-allowed" }));
    expect(screen.getByRole("alert")).toHaveTextContent(/microphone access was denied/i);
  });
});
