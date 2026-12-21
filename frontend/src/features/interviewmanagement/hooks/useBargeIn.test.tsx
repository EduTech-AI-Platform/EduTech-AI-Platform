import { act, renderHook } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { useBargeIn } from "./useBargeIn";

afterEach(() => vi.unstubAllGlobals());
describe("local interruption detection", () => {
    it("requires sustained voice-band energy and ignores brief noise and muted tracks", () => {
        let frame: FrameRequestCallback = () => undefined;
        let loud = false;
        const track = { enabled: true, readyState: "live" };
        const close = vi.fn();
        vi.stubGlobal("requestAnimationFrame", (callback: FrameRequestCallback) => { frame = callback; return 1; });
        vi.stubGlobal("cancelAnimationFrame", vi.fn());
        vi.stubGlobal("MediaStream", class {});
        vi.stubGlobal("AudioContext", class {
            sampleRate = 48000;
            createAnalyser = () => ({ fftSize: 1024, frequencyBinCount: 512,
                getFloatTimeDomainData: (data: Float32Array) => data.fill(loud ? .08 : .001),
                getByteFrequencyData: (data: Uint8Array) => data.fill(loud ? 100 : 0) });
            createMediaStreamSource = () => ({ connect: vi.fn(), disconnect: vi.fn() });
            resume = async () => undefined;
            close = close;
        });
        const interrupt = vi.fn();
        const stream = { getAudioTracks: () => [track] } as unknown as MediaStream;
        const { unmount } = renderHook(() => useBargeIn(stream, true, interrupt));
        act(() => { frame(0); loud = true; frame(10); frame(100); loud = false; frame(110); });
        expect(interrupt).not.toHaveBeenCalled();
        act(() => { track.enabled = false; loud = true; frame(200); frame(600); });
        expect(interrupt).not.toHaveBeenCalled();
        act(() => { track.enabled = true; frame(700); frame(1021); });
        expect(interrupt).toHaveBeenCalledTimes(1);
        unmount();
        expect(close).toHaveBeenCalledOnce();
    });
});
