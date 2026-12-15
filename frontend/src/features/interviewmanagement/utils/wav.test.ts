import { describe, expect, it } from "vitest";
import { encodeWav, SPEECH_SAMPLE_RATE } from "./wav";

const HEADER_BYTES = 44;
const HALF_SCALE = 16_384;

function bytesOf(blob: Blob): Promise<ArrayBuffer> {
    return new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(reader.result as ArrayBuffer);
        reader.onerror = () => reject(reader.error);
        reader.readAsArrayBuffer(blob);
    });
}

async function viewOf(samples: number[], rate?: number): Promise<DataView> {
    return new DataView(await bytesOf(encodeWav(new Float32Array(samples), rate)));
}

function tag(view: DataView, offset: number): string {
    return String.fromCharCode(view.getUint8(offset), view.getUint8(offset + 1), view.getUint8(offset + 2), view.getUint8(offset + 3));
}

describe("encodeWav", () => {
    it("writes the header the server expects: PCM, mono, 16 kHz, 16 bits", async () => {
        const view = await viewOf([0, 0, 0, 0]);

        expect(tag(view, 0)).toBe("RIFF");
        expect(tag(view, 8)).toBe("WAVE");
        expect(tag(view, 12)).toBe("fmt ");
        expect(view.getUint32(16, true)).toBe(16);
        expect(view.getUint16(20, true)).toBe(1);
        expect(view.getUint16(22, true)).toBe(1);
        expect(view.getUint32(24, true)).toBe(SPEECH_SAMPLE_RATE);
        expect(view.getUint32(28, true)).toBe(SPEECH_SAMPLE_RATE * 2);
        expect(view.getUint16(32, true)).toBe(2);
        expect(view.getUint16(34, true)).toBe(16);
        expect(tag(view, 36)).toBe("data");
    });

    it("states the size of the data and of the whole file", async () => {
        const view = await viewOf(new Array(100).fill(0));

        expect(view.getUint32(40, true)).toBe(200);
        expect(view.getUint32(4, true)).toBe(36 + 200);
        expect(view.byteLength).toBe(HEADER_BYTES + 200);
    });

    it("turns samples into signed 16 bit values and clips what is out of range", async () => {
        const view = await viewOf([0, 0.5, -0.5, 1, -1, 2, -2]);
        const sample = (index: number) => view.getInt16(HEADER_BYTES + index * 2, true);

        expect(sample(0)).toBe(0);
        expect(sample(1)).toBe(HALF_SCALE - 1);
        expect(sample(2)).toBe(-HALF_SCALE);
        expect(sample(3)).toBe(32_767);
        expect(sample(4)).toBe(-32_768);
        expect(sample(5)).toBe(32_767);
        expect(sample(6)).toBe(-32_768);
    });

    it("is labelled as a wav file and records the rate it was given", async () => {
        const blob = encodeWav(new Float32Array(2), 8_000);

        expect(blob.type).toBe("audio/wav");
        expect(new DataView(await bytesOf(blob)).getUint32(24, true)).toBe(8_000);
    });

    it("is a valid file even when nothing was recorded", async () => {
        const view = await viewOf([]);

        expect(view.byteLength).toBe(HEADER_BYTES);
        expect(view.getUint32(40, true)).toBe(0);
    });
});
