import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createAudioOrbVoiceDriver, createOrbSignal } from "./audioOrbVoiceDriver";

const decode = vi.fn();
const frames = new Map<number, FrameRequestCallback>();
let nextFrame = 0;
class FakeContext {
    static all: FakeContext[] = [];
    state = "suspended";
    destination = {};
    sampleRate = 48000;
    gain = { gain: { value: 1 }, connect: vi.fn(), disconnect: vi.fn() };
    analyser = { fftSize: 256, frequencyBinCount: 128, smoothingTimeConstant: 0, connect: vi.fn(), disconnect: vi.fn(),
        getByteTimeDomainData: vi.fn((data: Uint8Array) => data.fill(128 + Math.round(16 * this.gain.gain.value))),
        getByteFrequencyData: vi.fn((data: Uint8Array) => data.fill(Math.round(96 * this.gain.gain.value))) };
    sources: { buffer: unknown; connect: ReturnType<typeof vi.fn>; disconnect: ReturnType<typeof vi.fn>; start: ReturnType<typeof vi.fn>; stop: ReturnType<typeof vi.fn>; onended: (() => void) | null }[] = [];
    constructor() { FakeContext.all.push(this); }
    createGain() { return this.gain; }
    createAnalyser() { return this.analyser; }
    decodeAudioData = decode;
    setSinkId = vi.fn(async () => undefined);
    resume() { this.state = "running"; return Promise.resolve(); }
    close = vi.fn(async () => { this.state = "closed"; });
    createBufferSource() {
        const source = { buffer: null, connect: vi.fn(), disconnect: vi.fn(), start: vi.fn(), stop: vi.fn(), onended: null };
        this.sources.push(source); return source;
    }
}
const blob = () => ({ arrayBuffer: async () => new ArrayBuffer(4) }) as Blob;
function step(now: number) { const callbacks = [...frames.values()]; frames.clear(); callbacks.forEach(callback => callback(now)); }
async function started() { await vi.waitFor(() => expect(FakeContext.all.at(-1)?.sources[0]?.start).toHaveBeenCalledOnce()); return FakeContext.all.at(-1)!; }
beforeEach(() => {
    FakeContext.all = []; frames.clear(); nextFrame = 0;
    decode.mockReset().mockResolvedValue({ duration: 1 });
    vi.stubGlobal("AudioContext", FakeContext);
    vi.stubGlobal("requestAnimationFrame", vi.fn((callback: FrameRequestCallback) => { const id = ++nextFrame; frames.set(id, callback); return id; }));
    vi.stubGlobal("cancelAnimationFrame", vi.fn((id: number) => frames.delete(id)));
});
afterEach(() => { vi.restoreAllMocks(); vi.unstubAllGlobals(); vi.useRealTimers(); });

describe("audio orb playback", () => {
    it("stays lazy and analyses actual post-volume samples through the selected speaker", async () => {
        const signal = { current: createOrbSignal() };
        const connection = createAudioOrbVoiceDriver(signal);
        connection.driver.setVolume?.(.5);
        await connection.driver.setOutputDevice?.("speaker-usb");
        expect(FakeContext.all).toHaveLength(0);
        const playing = connection.driver.play(blob());
        const audio = await started();
        expect(audio.sources[0].connect).toHaveBeenCalledWith(audio.gain);
        expect(audio.gain.connect).toHaveBeenCalledWith(audio.analyser);
        expect(audio.analyser.connect).toHaveBeenCalledWith(audio.destination);
        expect(audio.setSinkId).toHaveBeenCalledWith("speaker-usb");
        step(0); expect(signal.current.level).toBeGreaterThan(0); expect(signal.current.bands[0]).toBe(48);
        step(10); expect(audio.analyser.getByteTimeDomainData).toHaveBeenCalledOnce();
        connection.driver.setVolume?.(0); step(40);
        expect(signal.current.level).toBe(0); expect(signal.current.bands[0]).toBe(0);
        audio.sources[0].onended?.(); await playing;
        expect(signal.current.playing).toBe(false); expect(frames.size).toBe(0);
        connection.dispose(); expect(audio.close).toHaveBeenCalledOnce();
    });
    it("immediately stops speech and clears visual data on barge-in", async () => {
        const signal = { current: createOrbSignal() };
        const connection = createAudioOrbVoiceDriver(signal);
        const ended = expect(connection.driver.play(blob())).rejects.toHaveProperty("name", "AbortError");
        const audio = await started(); step(0);
        connection.driver.stop(); await ended;
        expect(audio.sources[0].stop).toHaveBeenCalledOnce();
        expect(signal.current).toMatchObject({ level: 0, playing: false });
        expect([...signal.current.bands]).toEqual(Array(16).fill(0)); expect(frames.size).toBe(0);
        connection.dispose();
    });
    it("fences late decoding after stop and can reopen after StrictMode disposal", async () => {
        let finish!: (value: { duration: number }) => void;
        decode.mockImplementationOnce(() => new Promise(resolve => { finish = resolve; }));
        const connection = createAudioOrbVoiceDriver({ current: createOrbSignal() });
        const stopped = expect(connection.driver.play(blob())).rejects.toHaveProperty("name", "AbortError");
        await vi.waitFor(() => expect(decode).toHaveBeenCalledOnce()); connection.dispose();
        finish({ duration: 1 }); await stopped; expect(FakeContext.all[0].sources).toHaveLength(0);
        const playing = connection.driver.play(blob()); const audio = await started();
        expect(FakeContext.all).toHaveLength(2); audio.sources[0].onended?.(); await playing; connection.dispose();
    });
    it("bounds a blocked audio context without starting speech or animation", async () => {
        vi.useFakeTimers(); vi.spyOn(FakeContext.prototype, "resume").mockImplementation(() => new Promise(() => undefined));
        const signal = { current: createOrbSignal() }; const connection = createAudioOrbVoiceDriver(signal);
        const failed = expect(connection.driver.play(blob())).rejects.toThrow("blocked");
        await vi.advanceTimersByTimeAsync(1501); await failed;
        expect(FakeContext.all[0].sources).toHaveLength(0); expect(signal.current.playing).toBe(false);
        connection.dispose();
    });
    it("keeps reduced-motion speech audible without scheduling visual analysis frames", async () => {
        vi.stubGlobal("matchMedia", vi.fn(() => ({ matches: true })));
        const signal = { current: createOrbSignal() }; const connection = createAudioOrbVoiceDriver(signal);
        const playing = connection.driver.play(blob()); const audio = await started();
        expect(signal.current.playing).toBe(true); expect(requestAnimationFrame).not.toHaveBeenCalled();
        audio.sources[0].onended?.(); await playing; connection.dispose();
    });
    it("rejects invalid durations without creating a playback source", async () => {
        decode.mockResolvedValueOnce({ duration: 121 });
        const connection = createAudioOrbVoiceDriver({ current: createOrbSignal() });
        await expect(connection.driver.play(blob())).rejects.toThrow("duration");
        expect(FakeContext.all[0].sources).toHaveLength(0); connection.dispose();
    });
});
