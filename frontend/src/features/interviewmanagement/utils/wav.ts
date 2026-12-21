export const SPEECH_SAMPLE_RATE = 16_000;

const BITS_PER_SAMPLE = 16;
const BYTES_PER_SAMPLE = BITS_PER_SAMPLE / 8;
const HEADER_BYTES = 44;
const FORMAT_CHUNK_BYTES = 16;
const PCM_FORMAT = 1;
const MONO = 1;
const MAX_SAMPLE = 0x7fff;
const MIN_SAMPLE = 0x8000;
const RIFF_REMAINDER_OFFSET = 36;

function writeTag(view: DataView, offset: number, tag: string): void {
    for (let index = 0; index < tag.length; index++) {
        view.setUint8(offset + index, tag.charCodeAt(index));
    }
}

export function encodeWav(samples: Float32Array, sampleRate: number = SPEECH_SAMPLE_RATE): Blob {
    const dataBytes = samples.length * BYTES_PER_SAMPLE;
    const view = new DataView(new ArrayBuffer(HEADER_BYTES + dataBytes));
    writeHeader(view, dataBytes, sampleRate);
    samples.forEach((sample, index) => {
        const clipped = Math.max(-1, Math.min(1, sample));
        view.setInt16(HEADER_BYTES + index * BYTES_PER_SAMPLE, clipped < 0 ? clipped * MIN_SAMPLE : clipped * MAX_SAMPLE, true);
    });
    return new Blob([view], { type: "audio/wav" });
}

function writeHeader(view: DataView, dataBytes: number, sampleRate: number) {
    writeTag(view, 0, "RIFF");
    view.setUint32(4, RIFF_REMAINDER_OFFSET + dataBytes, true);
    writeTag(view, 8, "WAVE");
    writeTag(view, 12, "fmt ");
    view.setUint32(16, FORMAT_CHUNK_BYTES, true);
    view.setUint16(20, PCM_FORMAT, true);
    view.setUint16(22, MONO, true);
    view.setUint32(24, sampleRate, true);
    view.setUint32(28, sampleRate * MONO * BYTES_PER_SAMPLE, true);
    view.setUint16(32, MONO * BYTES_PER_SAMPLE, true);
    view.setUint16(34, BITS_PER_SAMPLE, true);
    writeTag(view, 36, "data");
    view.setUint32(40, dataBytes, true);
}

export function pcmWave(bytes: ArrayBuffer, rate: number) {
    if (bytes.byteLength === 0 || bytes.byteLength % 2 !== 0) throw new Error("Incomplete PCM audio");
    const header = new ArrayBuffer(HEADER_BYTES);
    writeHeader(new DataView(header), bytes.byteLength, rate);
    return new Blob([header, bytes], { type: "audio/wav" });
}
