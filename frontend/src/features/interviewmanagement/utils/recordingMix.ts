type Mix = {
    context: AudioContext;
    destination: MediaStreamAudioDestinationNode;
};

const mixes = new WeakMap<MediaStream, Mix>();

export async function createRecordingMix(stream: MediaStream) {
    if (typeof AudioContext === "undefined" || !AudioContext.prototype.createMediaStreamDestination) return null;
    const context = new AudioContext();
    try {
        let timeout: ReturnType<typeof setTimeout> | undefined;
        try {
            await Promise.race([
                context.resume(),
                new Promise<void>(resolve => { timeout = setTimeout(resolve, 1500); }),
            ]);
        } finally {
            clearTimeout(timeout);
        }
        if (context.state !== "running") {
            void context.close().catch(() => undefined);
            return null;
        }
        const destination = context.createMediaStreamDestination();
        const mic = context.createMediaStreamSource(stream);
        mic.connect(destination);
        const mix = { context, destination };
        mixes.set(stream, mix);
        return {
            audio: destination.stream,
            dispose() {
                if (mixes.get(stream) === mix) mixes.delete(stream);
                mic.disconnect();
                destination.stream.getTracks().forEach(track => track.stop());
                void context.close().catch(() => undefined);
            },
        };
    } catch (error) {
        void context.close().catch(() => undefined);
        throw error;
    }
}

export function attachInterviewer(stream: MediaStream | null, output: AudioNode) {
    const mix = stream && mixes.get(stream);
    if (!mix || mix.context.state === "closed") return;
    if (!(output.context instanceof AudioContext)) return;
    const bridge = output.context.createMediaStreamDestination();
    const source = mix.context.createMediaStreamSource(bridge.stream);
    output.connect(bridge);
    source.connect(mix.destination);
    return () => {
        source.disconnect();
        output.disconnect(bridge);
        bridge.stream.getTracks().forEach(track => track.stop());
    };
}
