import { expect, it, vi } from "vitest";
import { playPcm, questionStream } from "./questionStream";
import { pcmWave } from "./wav";

it("starts PCM before completion, preserves split samples and schedules audio in order", async () => {
    let writer!: ReadableStreamDefaultController<Uint8Array>;
    const stream = new ReadableStream<Uint8Array>({ start(controller) { writer = controller; } });
    const times: number[] = [];
    const samples: Float32Array[] = [];
    const started = vi.fn();
    const context = {
        currentTime: 0,
        createBuffer: (_: number, size: number, rate: number) => {
            const channel = new Float32Array(size);
            samples.push(channel);
            return { duration: size / rate, getChannelData: () => channel };
        },
        createBufferSource: () => ({
            connect() {}, disconnect() {}, stop() {}, onended: () => {},
            start(time: number) { times.push(time); queueMicrotask(() => this.onended()); },
        }),
    } as unknown as AudioContext;
    const playing = playPcm(stream, context, {} as AudioNode, new AbortController().signal, started);
    const first = new Uint8Array(3841);
    first[1] = 128;
    first[3840] = 255;
    writer.enqueue(first);
    await vi.waitFor(() => expect(started).toHaveBeenCalledOnce());
    writer.enqueue(Uint8Array.of(127));
    writer.close();
    await playing;
    expect(times[1] - times[0]).toBeCloseTo(0.08);
    expect(samples[0][0]).toBe(-1);
    expect(samples[1][0]).toBeCloseTo(1);
    expect(started).toHaveBeenCalledOnce();
});

it("rejects a missing completion marker and a partial replay sample", async () => {
    const stream = new ReadableStream<Uint8Array>({ start(controller) {
        controller.enqueue(Uint8Array.of(0, 0, 0, 2, 1, 2));
        controller.close();
    } });
    await expect(new Response(questionStream(stream)).arrayBuffer()).rejects.toThrow();
    expect(() => pcmWave(new ArrayBuffer(1), 24000)).toThrow();
    const replay = pcmWave(new ArrayBuffer(4), 24000);
    expect(replay.size).toBe(48);
    expect(replay.type).toBe("audio/wav");
});
