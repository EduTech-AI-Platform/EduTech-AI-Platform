import { act, renderHook } from "@testing-library/react";
import { StrictMode } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { useAudioRecorder } from "./useAudioRecorder";

class MockMediaRecorder {
  static instances: MockMediaRecorder[] = [];
  static isTypeSupported = vi.fn<(type: string) => boolean>(() => true);
  static defaultMimeType = "audio/webm";
  readonly mimeType: string;
  state: RecordingState = "inactive";
  ondataavailable: ((event: { data: Blob }) => void) | null = null;
  onstop: (() => void) | null = null;
  onerror: (() => void) | null = null;

  constructor(_stream: MediaStream, options?: MediaRecorderOptions) {
    this.mimeType = options?.mimeType ?? MockMediaRecorder.defaultMimeType;
    MockMediaRecorder.instances.push(this);
  }

  start = vi.fn(() => { this.state = "recording"; });
  stop = vi.fn(() => { this.state = "inactive"; });

  emitData(data: Blob) {
    this.ondataavailable?.({ data });
  }
}

function installRecorder() {
  MockMediaRecorder.instances = [];
  MockMediaRecorder.defaultMimeType = "audio/webm";
  MockMediaRecorder.isTypeSupported.mockReset().mockReturnValue(true);
  const tracks = [{ stop: vi.fn() }, { stop: vi.fn() }];
  const stream = { getTracks: () => tracks };
  const getUserMedia = vi.fn().mockResolvedValue(stream);
  vi.stubGlobal("MediaRecorder", MockMediaRecorder);
  vi.stubGlobal("navigator", { mediaDevices: { getUserMedia } });
  return { getUserMedia, stream, tracks };
}

function expectReleased(tracks: ReturnType<typeof installRecorder>["tracks"]) {
  for (const track of tracks) expect(track.stop).toHaveBeenCalledOnce();
}

afterEach(() => {
  vi.restoreAllMocks();
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe("useAudioRecorder", () => {
  it.each(["MediaRecorder", "navigator"])("reports unsupported without %s", async (missing) => {
    const { getUserMedia } = installRecorder();
    vi.stubGlobal(missing, missing === "navigator" ? { mediaDevices: {} } : undefined);
    const { result } = renderHook(() => useAudioRecorder());

    expect(result.current.isSupported).toBe(false);
    expect(result.current.status).toBe("unsupported");
    await act(() => result.current.startRecording());
    expect(result.current.error?.code).toBe("unsupported");
    expect(getUserMedia).not.toHaveBeenCalled();
  });

  it("negotiates the MIME type, includes the final chunk, and releases every track", async () => {
    const { tracks, getUserMedia } = installRecorder();
    MockMediaRecorder.isTypeSupported.mockImplementation((type) => type === "audio/mp4");
    const onRecordingComplete = vi.fn();
    const { result } = renderHook(() => useAudioRecorder({ onRecordingComplete }));
    expect(getUserMedia).not.toHaveBeenCalled();

    await act(() => result.current.startRecording());
    const [recorder] = MockMediaRecorder.instances;
    expect(getUserMedia).toHaveBeenCalledWith({ audio: true });
    expect(MockMediaRecorder.isTypeSupported.mock.calls).toEqual([
      ["audio/webm;codecs=opus"], ["audio/webm"], ["audio/mp4"],
    ]);
    expect(result.current.status).toBe("recording");
    expect(result.current.mimeType).toBe("audio/mp4");

    act(() => recorder.emitData(new Blob(["first"])));
    act(() => result.current.stopRecording());
    expectReleased(tracks);
    expect(onRecordingComplete).not.toHaveBeenCalled();
    act(() => {
      recorder.emitData(new Blob(["last"]));
      recorder.onstop?.();
    });

    const blob = result.current.audioBlob;
    expect(blob?.size).toBe(9);
    expect(blob?.type).toBe("audio/mp4");
    expect(result.current.status).toBe("stopped");
    expect(onRecordingComplete).toHaveBeenCalledExactlyOnceWith(blob, expect.any(Number));
    expectReleased(tracks);
  });

  it.each([[120, undefined], [120, 120], [2, 2]] as const)(
    "auto-stops within %d seconds when the requested duration is %s",
    async (seconds, maxDurationSeconds) => {
      vi.useFakeTimers();
      const { tracks } = installRecorder();
      const onRecordingComplete = vi.fn();
      const { result } = renderHook(() => useAudioRecorder({ maxDurationSeconds, onRecordingComplete }));
      await act(() => result.current.startRecording());
      const [recorder] = MockMediaRecorder.instances;

      expect(result.current.maxDurationSeconds).toBe(seconds);
      const scheduledStopMs = seconds * 1000 - 100;
      act(() => vi.advanceTimersByTime(scheduledStopMs - 1));
      expect(result.current.elapsedSeconds).toBe(seconds - 1);
      expect(recorder.stop).not.toHaveBeenCalled();
      act(() => vi.advanceTimersByTime(1));
      expect(recorder.stop).toHaveBeenCalledOnce();
      expectReleased(tracks);
      act(() => {
        recorder.emitData(new Blob(["final"]));
        recorder.onstop?.();
      });
      expect(result.current.elapsedSeconds).toBe(seconds - 1);
      expect(onRecordingComplete).toHaveBeenCalledExactlyOnceWith(result.current.audioBlob, scheduledStopMs / 1000);
    },
  );

  it.each([[119_950, "stopped"], [125_000, "error"]] as const)(
    "handles a deadline callback that runs at %d ms with status %s",
    async (stoppedAtMs, status) => {
      vi.useFakeTimers();
      const clock = vi.spyOn(performance, "now");
      clock.mockReturnValue(0);
      const { tracks } = installRecorder();
      const onRecordingComplete = vi.fn();
      const { result } = renderHook(() => useAudioRecorder({ onRecordingComplete }));
      await act(() => result.current.startRecording());
      const [recorder] = MockMediaRecorder.instances;

      act(() => recorder.emitData(new Blob(["early"])));
      clock.mockReturnValue(stoppedAtMs);
      act(() => vi.advanceTimersByTime(120_000));
      act(() => {
        recorder.emitData(new Blob(["late"]));
        recorder.onstop?.();
      });

      expect(recorder.stop).toHaveBeenCalledOnce();
      expectReleased(tracks);
      expect(result.current.status).toBe(status);
      if (status === "stopped") {
        expect(result.current.audioBlob?.size).toBe(9);
        expect(onRecordingComplete).toHaveBeenCalledExactlyOnceWith(result.current.audioBlob, stoppedAtMs / 1000);
      } else {
        expect(result.current.error?.code).toBe("recording-failed");
        expect(result.current.audioBlob).toBeNull();
        expect(onRecordingComplete).not.toHaveBeenCalled();
      }
    },
  );

  it("uses the time of a manual stop even when the final recorder event is delayed", async () => {
    vi.useFakeTimers();
    const { tracks } = installRecorder();
    const onRecordingComplete = vi.fn();
    const { result } = renderHook(() => useAudioRecorder({ maxDurationSeconds: 2, onRecordingComplete }));
    await act(() => result.current.startRecording());
    const [recorder] = MockMediaRecorder.instances;

    act(() => {
      vi.advanceTimersByTime(1500);
      result.current.stopRecording();
      vi.advanceTimersByTime(5000);
      recorder.emitData(new Blob(["final"]));
      recorder.onstop?.();
    });

    expectReleased(tracks);
    expect(result.current.status).toBe("stopped");
    expect(onRecordingComplete).toHaveBeenCalledExactlyOnceWith(result.current.audioBlob, 1.5);
  });

  it.each([undefined, 10 * 1024 * 1024, 3])("rejects accumulated bytes with a requested limit of %s", async (maxBytes) => {
    const { tracks } = installRecorder();
    const onRecordingComplete = vi.fn();
    const { result } = renderHook(() => useAudioRecorder({ maxBytes, onRecordingComplete }));
    await act(() => result.current.startRecording());
    const [recorder] = MockMediaRecorder.instances;

    act(() => recorder.emitData(new Blob([new Uint8Array(Math.min(maxBytes ?? Infinity, 5 * 1024 * 1024))])));
    expect(result.current.status).toBe("recording");
    act(() => recorder.emitData(new Blob(["a"])));
    expect(result.current.status).toBe("error");
    expect(result.current.error?.code).toBe("size-limit");
    expect(result.current.audioBlob).toBeNull();
    expect(recorder.stop).toHaveBeenCalledOnce();
    expectReleased(tracks);
    act(() => recorder.onstop?.());
    expect(onRecordingComplete).not.toHaveBeenCalled();
  });

  it.each([
    ["NotAllowedError", "not-allowed"],
    ["NotFoundError", "no-microphone"],
    ["NotReadableError", "recording-failed"],
  ])("maps microphone error %s to %s", async (name, code) => {
    const { getUserMedia } = installRecorder();
    getUserMedia.mockRejectedValueOnce({ name });
    const { result } = renderHook(() => useAudioRecorder());
    await act(() => result.current.startRecording());
    expect(result.current.status).toBe("error");
    expect(result.current.error?.code).toBe(code);
  });

  it("rejects an oversized final chunk after stopping", async () => {
    const { tracks } = installRecorder();
    const onRecordingComplete = vi.fn();
    const { result } = renderHook(() => useAudioRecorder({ maxBytes: 4, onRecordingComplete }));
    await act(() => result.current.startRecording());
    const [recorder] = MockMediaRecorder.instances;
    act(() => recorder.emitData(new Blob(["1234"])));
    act(() => result.current.stopRecording());
    act(() => {
      recorder.emitData(new Blob(["5"]));
      recorder.onstop?.();
    });

    expect(result.current.error?.code).toBe("size-limit");
    expect(result.current.audioBlob).toBeNull();
    expect(onRecordingComplete).not.toHaveBeenCalled();
    expectReleased(tracks);
  });

  it.each(["stop", "clear", "unmount"] as const)("ignores late permission after %s and releases all tracks", async (action) => {
    const { getUserMedia, stream, tracks } = installRecorder();
    let grantPermission!: (value: typeof stream) => void;
    getUserMedia.mockReturnValueOnce(new Promise((resolve) => { grantPermission = resolve; }));
    const onRecordingComplete = vi.fn();
    const { result, unmount } = renderHook(() => useAudioRecorder({ onRecordingComplete }), { wrapper: StrictMode });

    let started!: Promise<void>;
    act(() => {
      started = result.current.startRecording();
      void result.current.startRecording();
    });
    expect(getUserMedia).toHaveBeenCalledOnce();
    if (action === "unmount") unmount();
    if (action === "clear") act(() => result.current.clearRecording());
    if (action === "stop") act(() => result.current.stopRecording());
    await act(async () => {
      grantPermission(stream);
      await started;
    });

    expectReleased(tracks);
    expect(MockMediaRecorder.instances).toHaveLength(0);
    expect(onRecordingComplete).not.toHaveBeenCalled();
    expect(result.current.status).toBe("idle");
  });

  it.each(["clear", "unmount", "error"] as const)("discards chunks and releases tracks on %s", async (action) => {
    const { tracks } = installRecorder();
    const onRecordingComplete = vi.fn();
    const { result, unmount } = renderHook(() => useAudioRecorder({ onRecordingComplete }));
    await act(() => result.current.startRecording());
    const [recorder] = MockMediaRecorder.instances;
    const staleStop = recorder.onstop;
    act(() => recorder.emitData(new Blob(["discard"])));

    if (action === "unmount") unmount();
    if (action === "clear") act(() => result.current.clearRecording());
    if (action === "error") act(() => recorder.onerror?.());
    act(() => staleStop?.());

    expectReleased(tracks);
    expect(recorder.stop).toHaveBeenCalledOnce();
    expect(result.current.audioBlob).toBeNull();
    expect(onRecordingComplete).not.toHaveBeenCalled();
    if (action === "clear") expect(result.current.status).toBe("idle");
    if (action === "error") expect(result.current.error?.code).toBe("recording-failed");
  });

  it.each(["audio/wav", "audio/mpeg", "audio/ogg;codecs=opus", "video/webm", "audio/webm-other", ""])(
    "only delivers a fallback recording with an accepted base MIME type (%s)",
    async (type) => {
      const { tracks } = installRecorder();
      MockMediaRecorder.isTypeSupported.mockReturnValue(false);
      MockMediaRecorder.defaultMimeType = type;
      const onRecordingComplete = vi.fn();
      const { result } = renderHook(() => useAudioRecorder({ onRecordingComplete }));
      await act(() => result.current.startRecording());
      const [recorder] = MockMediaRecorder.instances;
      act(() => {
        recorder.emitData(new Blob(["audio"], { type }));
        recorder.onstop?.();
      });
      const accepted = ["audio/wav", "audio/mpeg", "audio/ogg;codecs=opus"].includes(type);
      expect(result.current.status).toBe(accepted ? "stopped" : "error");
      expect(result.current.audioBlob?.type).toBe(accepted ? type.split(";")[0] : undefined);
      expect(onRecordingComplete).toHaveBeenCalledTimes(accepted ? 1 : 0);
      expectReleased(tracks);
    },
  );
});
