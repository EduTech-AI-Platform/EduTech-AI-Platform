import { act, renderHook } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { useMicLevel } from "./useMicLevel";

afterEach(() => vi.unstubAllGlobals());

it("resumes a suspended analyser, measures quiet audio and cleans up without stopping the microphone", () => {
    let frame: FrameRequestCallback = () => undefined;
    let contextState = "suspended";
    const resume = vi.fn(async () => undefined);
    const disconnect = vi.fn();
    const close = vi.fn(async () => undefined);
    const track = { stop: vi.fn() };
    vi.stubGlobal("requestAnimationFrame", (callback: FrameRequestCallback) => { frame = callback; return 1; });
    vi.stubGlobal("cancelAnimationFrame", vi.fn());
    vi.stubGlobal("MediaStream", class {});
    vi.stubGlobal("AudioContext", class {
        get state() { return contextState; }
        createAnalyser = () => ({ fftSize: 512, getByteTimeDomainData: (data: Uint8Array) => data.fill(129) });
        createMediaStreamSource = () => ({ connect: vi.fn(), disconnect });
        resume = resume;
        close = close;
    });
    const stream = { getAudioTracks: () => [track] } as unknown as MediaStream;
    const { result, unmount } = renderHook(() => useMicLevel(stream));
    expect(resume).toHaveBeenCalledOnce();
    act(() => { frame(0); });
    expect(result.current).toBe(1 / 64);
    act(() => { window.dispatchEvent(new Event("pointerdown")); });
    expect(resume).toHaveBeenCalledTimes(2);
    contextState = "running";
    act(() => { window.dispatchEvent(new Event("keydown")); });
    expect(resume).toHaveBeenCalledTimes(2);
    unmount();
    contextState = "suspended";
    window.dispatchEvent(new Event("pointerdown"));
    expect(resume).toHaveBeenCalledTimes(2);
    expect(disconnect).toHaveBeenCalledOnce();
    expect(close).toHaveBeenCalledOnce();
    expect(track.stop).not.toHaveBeenCalled();
});
