import type { RecordingKind } from "../types/interview.types";

export interface RecordingUploader {
    start(kind: RecordingKind, mimeType: string): Promise<number>;
    send(kind: RecordingKind, sequence: number, data: Blob): Promise<number>;
}

export interface SessionRecorder {
    stopAndFlush(): Promise<void>;
    hasLostParts(): boolean;
}

export interface RecordingKinds {
    audio: boolean;
    video: boolean;
}

export const PART_MILLISECONDS = 5000;
export const UPLOAD_ATTEMPTS = 3;
export const RETRY_DELAY_MILLISECONDS = 1000;
const VIDEO_BITS_PER_SECOND = 800_000;
const AUDIO_BITS_PER_SECOND = 64_000;

const AUDIO_TYPES = ["audio/webm;codecs=opus", "audio/webm", "audio/mp4"];
const VIDEO_TYPES = ["video/webm;codecs=vp8,opus", "video/webm", "video/mp4"];

function supportedType(candidates: string[]): string | null {
    return candidates.find((type) => MediaRecorder.isTypeSupported(type)) ?? null;
}

function wait(milliseconds: number): Promise<void> {
    return new Promise((resolve) => window.setTimeout(resolve, milliseconds));
}

class TrackRecorder {
    private recorder: MediaRecorder | null = null;
    private sequence = 0;
    private chain: Promise<void> = Promise.resolve();
    lost = false;
    private readonly kind: RecordingKind;
    private readonly uploader: RecordingUploader;

    constructor(kind: RecordingKind, uploader: RecordingUploader) {
        this.kind = kind;
        this.uploader = uploader;
    }

    async begin(stream: MediaStream, mimeType: string): Promise<void> {
        this.sequence = await this.uploader.start(this.kind, mimeType);
        const bits = this.kind === "VIDEO" ? { videoBitsPerSecond: VIDEO_BITS_PER_SECOND, audioBitsPerSecond: AUDIO_BITS_PER_SECOND }
            : { audioBitsPerSecond: AUDIO_BITS_PER_SECOND };
        this.recorder = new MediaRecorder(stream, { mimeType, ...bits });
        this.recorder.ondataavailable = (event) => {
            if (event.data.size > 0) this.enqueue(event.data);
        };
        this.recorder.start(PART_MILLISECONDS);
    }

    async stop(): Promise<void> {
        const recorder = this.recorder;
        if (recorder && recorder.state !== "inactive") {
            await new Promise<void>((resolve) => {
                recorder.onstop = () => resolve();
                recorder.stop();
            });
        }
        await this.chain;
    }

    private enqueue(data: Blob): void {
        const sequence = this.sequence;
        this.sequence += 1;
        this.chain = this.chain.then(() => this.upload(sequence, data));
    }

    private async upload(sequence: number, data: Blob): Promise<void> {
        if (this.lost) return;
        for (let attempt = 1; attempt <= UPLOAD_ATTEMPTS; attempt += 1) {
            try {
                await this.uploader.send(this.kind, sequence, data);
                return;
            } catch {
                if (attempt === UPLOAD_ATTEMPTS) this.lost = true;
                else await wait(RETRY_DELAY_MILLISECONDS * attempt);
            }
        }
    }
}

export async function startSessionRecorder(
    stream: MediaStream,
    uploader: RecordingUploader,
    kinds: RecordingKinds = { audio: true, video: true },
): Promise<SessionRecorder> {
    const audioType = kinds.audio ? supportedType(AUDIO_TYPES) : null;
    const videoType = kinds.video ? supportedType(VIDEO_TYPES) : null;
    if ((kinds.audio && !audioType) || (kinds.video && !videoType)) {
        const error = new Error("This browser cannot record what the interview needs");
        error.name = "NotSupportedError";
        throw error;
    }
    const tracks: TrackRecorder[] = [];
    if (audioType) {
        const audio = new TrackRecorder("AUDIO", uploader);
        await audio.begin(new MediaStream(stream.getAudioTracks()), audioType);
        tracks.push(audio);
    }
    if (videoType) {
        const video = new TrackRecorder("VIDEO", uploader);
        // A video kept without the audio of the candidate must not carry the voice either.
        await video.begin(kinds.audio ? stream : new MediaStream(stream.getVideoTracks()), videoType);
        tracks.push(video);
    }
    return {
        stopAndFlush: async () => {
            await Promise.all(tracks.map((track) => track.stop()));
        },
        hasLostParts: () => tracks.some((track) => track.lost),
    };
}
