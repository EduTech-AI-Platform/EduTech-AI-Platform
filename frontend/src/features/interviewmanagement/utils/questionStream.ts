const MAX_BYTES = 8 * 1024 * 1024;

export function questionStream(body: ReadableStream<Uint8Array>) {
    let header = 0;
    let size = 0;
    let total = 0;
    let ended = false;
    return body.pipeThrough(new TransformStream<Uint8Array, Uint8Array>({
        transform(bytes, controller) {
            let offset = 0;
            while (offset < bytes.length) {
                if (ended) throw new Error("Unexpected trailing audio");
                if (header < 4) {
                    size = size * 256 + bytes[offset++];
                    if (++header === 4) {
                        if (size === 0) ended = true;
                        total += size;
                        if (total > MAX_BYTES) throw new Error("Audio exceeds the limit");
                    }
                    continue;
                }
                const take = Math.min(size, bytes.length - offset);
                controller.enqueue(bytes.slice(offset, offset + take));
                offset += take;
                size -= take;
                if (size === 0) header = 0;
            }
        },
        flush() {
            if (!ended || !total) throw new Error("Incomplete audio");
        },
    }));
}

export async function playMp3(stream: ReadableStream<Uint8Array>, context: AudioContext, output: AudioNode,
                              signal: AbortSignal, onStart: () => void): Promise<void> {
    const media = new MediaSource();
    const url = URL.createObjectURL(media);
    const audio = new Audio();
    const node = context.createMediaElementSource(audio);
    const reader = stream.getReader();
    const events = new AbortController();
    const wait = (target: EventTarget, name: string) => new Promise<void>((resolve, reject) => {
        const cleanup = () => {
            target.removeEventListener(name, done);
            target.removeEventListener("error", fail);
            events.signal.removeEventListener("abort", fail);
        };
        const done = () => { cleanup(); resolve(); };
        const fail = () => { cleanup(); reject(new Error("Audio stream stopped")); };
        target.addEventListener(name, done);
        target.addEventListener("error", fail);
        events.signal.addEventListener("abort", fail);
    });
    const stop = () => {
        audio.pause();
        node.disconnect();
        events.abort();
        void reader.cancel().catch(() => undefined);
    };
    const timer = setTimeout(stop, 120000);
    signal.addEventListener("abort", stop, { once: true });
    try {
        signal.throwIfAborted();
        node.connect(output);
        const opened = wait(media, "sourceopen");
        audio.src = url;
        audio.onplaying = onStart;
        audio.onerror = stop;
        await opened;
        const source = media.addSourceBuffer("audio/mpeg");
        let play: Promise<void> | undefined;
        for (;;) {
            const { done, value } = await reader.read();
            events.signal.throwIfAborted();
            if (done) break;
            source.appendBuffer(value.slice().buffer);
            await wait(source, "updateend");
            play ??= audio.play().catch(stop);
        }
        if (!play || !source.buffered.length || source.buffered.end(source.buffered.length - 1) > 120) {
            throw new Error("Invalid MP3 stream");
        }
        const ended = wait(audio, "ended");
        media.endOfStream();
        await Promise.all([ended, play]);
        events.signal.throwIfAborted();
    } finally {
        clearTimeout(timer);
        signal.removeEventListener("abort", stop);
        audio.onplaying = null;
        audio.onerror = null;
        stop();
        audio.removeAttribute("src");
        audio.load();
        URL.revokeObjectURL(url);
    }
}

export const GEMINI_SAMPLE_RATE = 24000;

export async function playPcm(stream: ReadableStream<Uint8Array>, context: AudioContext, output: AudioNode,
                              signal: AbortSignal, onStart: () => void) {
    const reader = stream.getReader();
    const nodes = new Set<AudioBufferSourceNode>();
    let cursor = 0;
    let pending = new Uint8Array(0);
    let started = false;
    let drained = Promise.resolve();
    const stop = () => {
        void reader.cancel().catch(() => undefined);
        nodes.forEach(node => { node.stop(); node.disconnect(); });
    };
    signal.addEventListener("abort", stop, { once: true });
    try {
        while (true) {
            signal.throwIfAborted();
            const { value, done } = await reader.read();
            signal.throwIfAborted();
            if (value) {
                const joined = new Uint8Array(pending.length + value.length);
                joined.set(pending);
                joined.set(value, pending.length);
                pending = joined;
            }
            if (done && pending.length % 2) throw new Error("Truncated PCM sample");
            if (pending.length >= 3840 || (done && pending.length)) {
                const samples = Math.floor(pending.length / 2);
                const buffer = context.createBuffer(1, samples, GEMINI_SAMPLE_RATE);
                const channel = buffer.getChannelData(0);
                const data = new DataView(pending.buffer);
                for (let n = 0; n < samples; n++) channel[n] = data.getInt16(n * 2, true) / 32768;
                pending = pending.slice(samples * 2);
                const node = context.createBufferSource();
                node.buffer = buffer;
                node.connect(output);
                nodes.add(node);
                drained = new Promise<void>(resolve => {
                    node.onended = () => { nodes.delete(node); node.disconnect(); resolve(); };
                });
                cursor = Math.max(cursor, context.currentTime + 0.02);
                node.start(cursor);
                cursor += buffer.duration;
                if (!started) { started = true; onStart(); }
            }
            if (done) break;
        }
        await drained;
        signal.throwIfAborted();
    } finally {
        signal.removeEventListener("abort", stop);
        stop();
        reader.releaseLock();
    }
}
