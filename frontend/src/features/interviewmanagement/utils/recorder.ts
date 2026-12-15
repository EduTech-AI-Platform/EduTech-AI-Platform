import { encodeWav, SPEECH_SAMPLE_RATE } from "./wav";

export interface Recorder {
    stop(): Promise<Blob>;
    cancel(): void;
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

async function toSpeechWav(recorded: Blob): Promise<Blob> {
    const context = new AudioContext();
    try {
        const decoded = await context.decodeAudioData(await recorded.arrayBuffer());
        const length = Math.max(1, Math.ceil(decoded.duration * SPEECH_SAMPLE_RATE));
        const offline = new OfflineAudioContext(1, length, SPEECH_SAMPLE_RATE);
        const source = offline.createBufferSource();
        source.buffer = decoded;
        source.connect(offline.destination);
        source.start();
        const rendered = await offline.startRendering();
        return encodeWav(rendered.getChannelData(0), SPEECH_SAMPLE_RATE);
    } finally {
        void context.close();
    }
}

export async function startRecording(): Promise<Recorder> {
    if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === "undefined") {
        throw failure(RECORDING_ERRORS.unsupported, "Recording is not supported here");
    }
    const stream = await navigator.mediaDevices.getUserMedia({ audio: { channelCount: 1, echoCancellation: true, noiseSuppression: true } });
    const recorder = new MediaRecorder(stream);
    const chunks: Blob[] = [];
    recorder.ondataavailable = (event) => {
        if (event.data.size > 0) chunks.push(event.data);
    };
    const release = () => stream.getTracks().forEach((track) => track.stop());
    recorder.start();
    return {
        stop: () => new Promise<Blob>((resolve, reject) => {
            recorder.onstop = () => {
                release();
                toSpeechWav(new Blob(chunks, { type: recorder.mimeType })).then(resolve, reject);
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
