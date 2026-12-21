import { act, renderHook, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { useQuestionVoice } from "./useQuestionVoice";

class NativeAudio {
    static instances: NativeAudio[] = [];
    onended: (() => void) | null = null;
    play = vi.fn(async () => undefined);
    pause = vi.fn();
    constructor(readonly src: string) { NativeAudio.instances.push(this); }
}

beforeEach(() => {
    NativeAudio.instances = [];
    vi.stubGlobal("Audio", NativeAudio);
    Object.defineProperty(URL, "createObjectURL", { configurable: true, value: vi.fn(() => "blob:question") });
    Object.defineProperty(URL, "revokeObjectURL", { configurable: true, value: vi.fn() });
});
afterEach(() => vi.unstubAllGlobals());

describe("question playback through the voice driver", () => {
    it("starts while downloading, waits for playback to end and replays without a second request", async () => {
        let push!: ReadableStreamDefaultController<Uint8Array>;
        const source = new ReadableStream<Uint8Array>({ start(controller) { push = controller; } });
        const load = vi.fn(async () => new Response(source, { headers: { "Content-Type": "application/x-interview-mp3" } }));
        let finish!: () => void;
        const driver = {
            stop: vi.fn(), play: vi.fn(async () => undefined),
            playStream: vi.fn(async (input: ReadableStream<Uint8Array>, start: () => void) => {
                await input.getReader().read();
                start();
                await new Promise<void>(resolve => { finish = resolve; });
            }),
        };
        const { result } = renderHook(() => useQuestionVoice({ questionNumber: 1, available: true, load, driver }));
        push.enqueue(Uint8Array.of(0, 0));
        push.enqueue(Uint8Array.of(0, 2, 1, 2));
        await waitFor(() => expect(result.current.interrupt).toBeDefined());
        expect(result.current.ready).toBe(false);
        push.enqueue(Uint8Array.of(0, 0, 0, 0));
        push.close();
        await waitFor(() => expect(URL.createObjectURL).toHaveBeenCalled());
        expect(result.current.ready).toBe(false);
        await act(async () => finish());
        expect(result.current.ready).toBe(true);
        act(() => result.current.listen());
        await waitFor(() => expect(driver.play).toHaveBeenCalledOnce());
        expect(load).toHaveBeenCalledOnce();
    });

    it("never enables answers on a truncated stream", async () => {
        const load = async () => new Response(Uint8Array.of(0, 0, 0, 2, 1, 2), {
            headers: { "Content-Type": "application/x-interview-mp3" },
        });
        const driver = { stop: vi.fn(), play: vi.fn(), playStream: vi.fn(async () => undefined) };
        const { result } = renderHook(() => useQuestionVoice({ questionNumber: 1, available: true, load, driver }));
        await waitFor(() => expect(result.current.notice).toBeTruthy());
        expect(result.current.ready).toBe(false);
        expect(driver.play).not.toHaveBeenCalled();
    });

    it("enables interruption only after the driver starts and resets readiness for the next question", async () => {
        let start!: () => void;
        const driver = {
            play: vi.fn((_blob: Blob, onStart?: () => void) => new Promise<void>(() => { start = onStart!; })),
            stop: vi.fn(),
        };
        const { result, rerender } = renderHook(({ number }) => useQuestionVoice({
            questionNumber: number, available: true, load: async () => new Blob(["audio"]), driver,
        }), { initialProps: { number: 1 } });
        await waitFor(() => expect(driver.play).toHaveBeenCalledOnce());
        expect(result.current.interrupt).toBeUndefined();
        expect(result.current.ready).toBe(false);
        act(() => start());
        expect(result.current.ready).toBe(false);
        act(() => result.current.interrupt?.());
        expect(result.current.ready).toBe(true);
        expect(driver.stop).toHaveBeenCalledOnce();
        rerender({ number: 2 });
        expect(result.current.ready).toBe(false);
        expect(result.current.interrupt).toBeUndefined();
    });

    it("uses the selected speaker before avatar speech begins", async () => {
        const order: string[] = [];
        const driver = { setOutputDevice: vi.fn(async (id: string) => { order.push(id); }), play: vi.fn(async () => { order.push("play"); }), stop: vi.fn() };
        renderHook(() => useQuestionVoice({ questionNumber: 1, available: true, load: async () => new Blob(), driver, outputDeviceId: "usb-speaker" }));
        await waitFor(() => expect(order).toEqual(["usb-speaker", "play"]));
        expect(NativeAudio.instances).toHaveLength(0);
    });

    it("does not play a second local voice or finish before the video completes", async () => {
        let complete!: () => void;
        const driver = { play: vi.fn(() => new Promise<void>((resolve) => { complete = resolve; })), stop: vi.fn() };
        const audio = new Blob(["question"]);
        const load = vi.fn(async () => audio);
        const { result } = renderHook(() => useQuestionVoice({ questionNumber: 1, available: true, load, driver }));
        await waitFor(() => expect(driver.play).toHaveBeenCalledWith(audio, expect.any(Function)));
        expect(result.current.state).toBe("playing");
        expect(NativeAudio.instances).toHaveLength(0);
        await act(async () => complete());
        expect(result.current.state).toBe("idle");
        expect(load).toHaveBeenCalledTimes(1);
    });

    it("does not start native audio after Stop while speaker routing is still pending", async () => {
        let routed!: () => void;
        Object.defineProperty(NativeAudio.prototype, "setSinkId", { configurable: true, value: vi.fn(() => new Promise<void>((resolve) => { routed = resolve; })) });
        const { result } = renderHook(() => useQuestionVoice({ questionNumber: 1, available: true, load: async () => new Blob(), outputDeviceId: "speaker" }));
        await waitFor(() => expect(NativeAudio.instances).toHaveLength(1));
        act(() => result.current.stop());
        await act(async () => routed());
        expect(NativeAudio.instances[0].play).not.toHaveBeenCalled();
        delete (NativeAudio.prototype as { setSinkId?: unknown }).setSinkId;
    });
    it("updates volume during playback without loading or replaying the question", async () => {
        const setVolume = vi.fn();
        const driver = { setVolume, play: vi.fn(() => new Promise<void>(() => undefined)), stop: vi.fn() };
        const load = vi.fn(async () => new Blob());
        const { rerender } = renderHook(({ volume }) => useQuestionVoice({ questionNumber: 1, available: true, load, driver, volume }), { initialProps: { volume: 1 } });
        await waitFor(() => expect(driver.play).toHaveBeenCalledOnce());
        rerender({ volume: .4 });
        expect(setVolume).toHaveBeenLastCalledWith(.4);
        expect(load).toHaveBeenCalledOnce();
        expect(driver.play).toHaveBeenCalledOnce();
    });
    it("uses the cached voice when the video provider fails", async () => {
        const driver = { play: vi.fn(async () => { throw new Error("video failed"); }), stop: vi.fn() };
        const load = vi.fn(async () => new Blob(["question"]));
        const { result } = renderHook(() => useQuestionVoice({ questionNumber: 1, available: true, load, driver }));
        await waitFor(() => expect(NativeAudio.instances).toHaveLength(1));
        expect(NativeAudio.instances[0].play).toHaveBeenCalledTimes(1);
        expect(load).toHaveBeenCalledTimes(1);
        expect(result.current.state).toBe("playing");
    });

    it("stops remote playback on leaving the room", async () => {
        const driver = { play: vi.fn(() => new Promise<void>(() => undefined)), stop: vi.fn() };
        const { unmount } = renderHook(() => useQuestionVoice({ questionNumber: 1, available: true, load: async () => new Blob(), driver }));
        await waitFor(() => expect(driver.play).toHaveBeenCalledTimes(1));
        unmount();
        expect(driver.stop).toHaveBeenCalledTimes(1);
    });

    it("waits for the video connection before loading the first question audio", async () => {
        const load = vi.fn(async () => new Blob());
        const { rerender } = renderHook(({ ready }) => useQuestionVoice({ questionNumber: 1, available: ready, load }), { initialProps: { ready: false } });
        await act(async () => { await new Promise((resolve) => setTimeout(resolve, 10)); });
        expect(load).not.toHaveBeenCalled();
        rerender({ ready: true });
        await waitFor(() => expect(load).toHaveBeenCalledTimes(1));
    });

    it("marks autoplay pending as soon as the presenter becomes ready", async () => {
        const load = vi.fn(() => new Promise<Blob>(() => undefined));
        const { result, rerender } = renderHook(({ ready }) => useQuestionVoice({ questionNumber: 1, available: ready, load }), { initialProps: { ready: false } });
        expect(result.current.pending).toBe(false);
        rerender({ ready: true });
        expect(result.current.pending).toBe(true);
        await waitFor(() => expect(result.current.state).toBe("loading"));
        expect(result.current.pending).toBe(false);
    });
});
