import { act, renderHook } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { useSpeechToText } from "./useSpeechToText";

type MockItem = { isFinal: boolean; 0: { transcript: string }; length: number };
type MockResultEvent = { resultIndex: number; results: MockItem[] };

class MockSpeechRecognition {
  static instances: MockSpeechRecognition[] = [];
  lang = "";
  continuous = false;
  interimResults = false;
  maxAlternatives = 0;
  onresult: ((event: MockResultEvent) => void) | null = null;
  onerror: ((event: { error: string }) => void) | null = null;
  onend: (() => void) | null = null;
  start = vi.fn();
  stop = vi.fn();
  abort = vi.fn();

  constructor() {
    MockSpeechRecognition.instances.push(this);
  }
}

function item(transcript: string, isFinal: boolean): MockItem {
  return { isFinal, 0: { transcript }, length: 1 };
}

function installSpeechRecognition() {
  MockSpeechRecognition.instances = [];
  Object.defineProperty(window, "SpeechRecognition", {
    configurable: true,
    value: MockSpeechRecognition,
  });
  return MockSpeechRecognition.instances;
}

afterEach(() => {
  Reflect.deleteProperty(window, "SpeechRecognition");
  Reflect.deleteProperty(window, "webkitSpeechRecognition");
});

describe("useSpeechToText", () => {
  it("reports unsupported when neither SpeechRecognition constructor exists", () => {
    const { result } = renderHook(() => useSpeechToText());
    expect(result.current.isSupported).toBe(false);
    expect(result.current.status).toBe("unsupported");
    act(() => result.current.start());
    expect(result.current.error?.code).toBe("unsupported");
  });

  it("starts only on explicit start with vi-VN by default and stops on request", () => {
    const instances = installSpeechRecognition();
    const { result } = renderHook(() => useSpeechToText());
    expect(instances).toHaveLength(0);

    act(() => result.current.start());
    expect(instances).toHaveLength(1);
    expect(instances[0].lang).toBe("vi-VN");
    expect(result.current.status).toBe("listening");

    act(() => result.current.stop());
    expect(instances[0].stop).toHaveBeenCalledOnce();
    act(() => instances[0].onend?.());
    expect(result.current.status).toBe("idle");
  });

  it("separates interim and final text without duplicating cumulative results", () => {
    const instances = installSpeechRecognition();
    const onFinalChunk = vi.fn();
    const { result } = renderHook(() => useSpeechToText({ onFinalChunk }));
    act(() => result.current.start());
    const recognition = instances[0];

    act(() => recognition.onresult?.({ resultIndex: 0, results: [item("Nguyễn", false)] }));
    expect(result.current.interimTranscript).toBe("Nguyễn");
    expect(result.current.finalTranscript).toBe("");
    expect(onFinalChunk).not.toHaveBeenCalled();

    act(() => recognition.onresult?.({ resultIndex: 0, results: [item("Nguyễn Văn", true)] }));
    expect(result.current.interimTranscript).toBe("");
    expect(result.current.finalTranscript).toBe("Nguyễn Văn");
    expect(onFinalChunk).toHaveBeenCalledExactlyOnceWith("Nguyễn Văn");

    act(() => recognition.onresult?.({
      resultIndex: 1,
      results: [item("Nguyễn Văn", true), item("An", true)],
    }));
    expect(result.current.finalTranscript).toBe("Nguyễn Văn An");
    expect(onFinalChunk).toHaveBeenLastCalledWith("An");
    expect(onFinalChunk).toHaveBeenCalledTimes(2);
  });

  it.each([
    ["not-allowed", "not-allowed"],
    ["no-speech", "no-speech"],
    ["network", "network"],
  ])("maps %s to a readable error and leaves listening state", (browserError, expectedCode) => {
    const instances = installSpeechRecognition();
    const { result } = renderHook(() => useSpeechToText());
    act(() => result.current.start());
    act(() => instances[0].onerror?.({ error: browserError }));
    expect(result.current.status).toBe("error");
    expect(result.current.error?.code).toBe(expectedCode);
    expect(result.current.error?.message).toBeTruthy();
  });

  it("reflects browser onend and aborts active recognition on unmount", () => {
    const instances = installSpeechRecognition();
    const onSessionEnd = vi.fn();
    const { result, unmount } = renderHook(() => useSpeechToText({ onSessionEnd }));
    act(() => result.current.start());
    act(() => instances[0].onend?.());
    expect(result.current.status).toBe("idle");
    expect(onSessionEnd).toHaveBeenCalledOnce();

    act(() => result.current.start());
    const active = instances[1];
    unmount();
    expect(active.abort).toHaveBeenCalledOnce();
  });
});
