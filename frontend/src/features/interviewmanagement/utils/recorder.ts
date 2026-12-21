import { encodeWav, SPEECH_SAMPLE_RATE } from "./wav";

export interface Recorder {
    stop(): Promise<Blob>;
    cancel(): void;
    markStart?(): void;
}

export const RECORDING_ERRORS = {
    denied: "NotAllowedError",
    missing: "NotFoundError",
    unsupported: "NotSupportedError",
} as const;

function failure(name: string, message: string): Error {
    const error = new Error(message);
    error.name = name;
    return error;
}

async function toSpeechWav(recorded: Blob, startSeconds = 0): Promise<Blob> {
    const context = new AudioContext();
    try {
        const decoded = await context.decodeAudioData(await recorded.arrayBuffer());
        const offset = Math.min(startSeconds, Math.max(0, decoded.duration - .1));
        const length = Math.max(1, Math.ceil((decoded.duration - offset) * SPEECH_SAMPLE_RATE));
        const offline = new OfflineAudioContext(1, length, SPEECH_SAMPLE_RATE);
        const source = offline.createBufferSource();
        source.buffer = decoded;
        source.connect(offline.destination);
        source.start(0, offset);
        const rendered = await offline.startRendering();
        return encodeWav(rendered.getChannelData(0), SPEECH_SAMPLE_RATE);
    } finally {
        void context.close();
    }
}

export async function startRecording(existing?: MediaStream | null): Promise<Recorder> {
    if ((!existing && !navigator.mediaDevices?.getUserMedia) || typeof MediaRecorder === "undefined") {
        throw failure(RECORDING_ERRORS.unsupported, "Recording is not supported here");
    }
    const stream = existing ?? await navigator.mediaDevices.getUserMedia({ audio: { channelCount: 1, echoCancellation: true, noiseSuppression: true } });
    const recorder = new MediaRecorder(existing ? new MediaStream(existing.getAudioTracks()) : stream);
    const chunks: Blob[] = [];
    recorder.ondataavailable = (event) => {
        if (event.data.size > 0) chunks.push(event.data);
    };
    const release = () => { if (!existing) stream.getTracks().forEach((track) => track.stop()); };
    const startedAt = performance.now();
    let offset = 0;
    recorder.start();
    return {
        markStart: () => { offset = Math.max(0, (performance.now() - startedAt) / 1000 - .5); },
        stop: () => new Promise<Blob>((resolve, reject) => {
            recorder.onstop = () => {
                release();
                toSpeechWav(new Blob(chunks, { type: recorder.mimeType }), offset).then(resolve, reject);
            };
            recorder.stop();
        }),
        cancel: () => {
            recorder.onstop = null;
            if (recorder.state !== "inactive") recorder.stop();
            release();
        },
    };
}
