import type { RecordingJournal } from "./recordingRecovery";
import { createRecordingMix } from "./recordingMix";
import type { RecordingKind } from "../types/interview.types";

export interface RecordingUploader {
    journal?: RecordingJournal;
    start(kind: RecordingKind, mimeType: string, recorderId?: string): Promise<number>;
    send(kind: RecordingKind, sequence: number, data: Blob, recorderId?: string): Promise<number>;
    onStorageError?(): void;
    onPendingChange?(pending: boolean): void;
}

export interface SessionRecorder {
    flushForHandoff(): Promise<void>;
    resume(): Promise<void>;
    discard(): Promise<void>;
    stopAndFlush(): Promise<void>;
    hasLostParts(): boolean;
}

export interface RecordingKinds { audio: boolean; video: boolean; }
export const PART_MILLISECONDS = 5000;
export const UPLOAD_ATTEMPTS = 3;
export const RETRY_DELAY_MILLISECONDS = 1000;
export const MAX_PENDING_BYTES = 128 * 1024 * 1024;
const VIDEO_BITS_PER_SECOND = 1_500_000;
const SESSION_BUDGET_BITS = 450 * 1024 * 1024 * 8;
const AUDIO_BITS_PER_SECOND = 64_000;
const EVENT_TIMEOUT_MILLISECONDS = 10000;
const AUDIO_TYPES = ["audio/webm;codecs=opus", "audio/webm", "audio/mp4"];
function videoTypes(audio: boolean): string[] {
    const h264 = audio ? "video/webm;codecs=h264,opus" : "video/webm;codecs=h264";
    return [h264, audio ? "video/webm;codecs=vp8,opus" : "video/webm;codecs=vp8", "video/webm", "video/mp4"];
}

function videoBitrate(durationMinutes: number | null | undefined, audio: boolean): number {
    if (!durationMinutes || durationMinutes < 1) return VIDEO_BITS_PER_SECOND;
    const audioBudget = audio ? 2 * AUDIO_BITS_PER_SECOND : 0;
    return Math.min(VIDEO_BITS_PER_SECOND, Math.max(200_000, Math.floor(SESSION_BUDGET_BITS / (60 * durationMinutes)) - audioBudget));
}

const UPLOAD_PROBLEM = "Your recording has not been saved. Keep this tab open and retry the upload.";
function supportedType(candidates: string[]): string | null { return candidates.find((type) => MediaRecorder.isTypeSupported(type)) ?? null; }
function wait(milliseconds: number): Promise<void> { return new Promise((resolve) => window.setTimeout(resolve, milliseconds)); }

class TrackRecorder {
    private recorder: MediaRecorder | null = null;
    private sequence = 0;
    private readonly recorderId = crypto.randomUUID();
    private chain: Promise<void> = Promise.resolve();
    private active = false;
    private uploading = true;
    private blocked = false;
    private bufferPaused = false;
    private capturingBoundary = false;
    private pendingBytes = 0;
    private writes = Promise.resolve();
    private queue: { sequence: number; data: Blob; saved?: Promise<(() => Promise<undefined>) | undefined> }[] = [];
    private retryTimer?: number;
    private retryBoundary = Infinity;
    private readonly reconnect = () => {
        if (this.active && this.blocked) void this.pump(this.retryBoundary, true);
    };
    private readonly checkpoint = () => {
        if (document.hidden && this.recorder?.state === "recording" && !this.capturingBoundary) this.recorder.requestData();
    };
    private detach() {
        window.clearTimeout(this.retryTimer);
        window.removeEventListener("online", this.reconnect);
        document.removeEventListener("visibilitychange", this.checkpoint);
    }
    private nextData: (() => void) | null = null;
    private readonly kind: RecordingKind;
    private readonly uploader: RecordingUploader;
    constructor(kind: RecordingKind, uploader: RecordingUploader) { this.kind = kind; this.uploader = uploader; }
    async begin(stream: MediaStream, mimeType: string, videoBitsPerSecond?: number): Promise<void> {
        this.sequence = await this.uploader.start(this.kind, mimeType, this.recorderId);
        const bits = this.kind === "VIDEO" ? { videoBitsPerSecond, audioBitsPerSecond: AUDIO_BITS_PER_SECOND } : { audioBitsPerSecond: AUDIO_BITS_PER_SECOND };
        this.recorder = new MediaRecorder(stream, { mimeType, ...bits });
        this.recorder.ondataavailable = (event) => {
            if (event.data.size) {
                const sequence = this.sequence++;
                const data = event.data;
                const journal = this.uploader.journal;
                const saved = journal && this.writes.then(() => journal.save(this.kind, sequence, data, this.recorderId))
                    .catch(() => { this.uploader.onStorageError?.(); return undefined; });
                if (saved) this.writes = saved.then(() => undefined);
                this.queue.push({ sequence, data, saved });
                this.pendingBytes += event.data.size;
                if (this.pendingBytes >= MAX_PENDING_BYTES && this.recorder?.state === "recording") {
                    this.bufferPaused = true;
                    this.recorder.pause();
                    this.changed();
                }
                if (this.active && this.uploading && !this.blocked) void this.pump();
            }
            this.nextData?.();
        };
        this.recorder.start(PART_MILLISECONDS);
    }
    activate(): void {
        this.active = true;
        window.addEventListener("online", this.reconnect);
        document.addEventListener("visibilitychange", this.checkpoint);
        void this.pump();
    }
    hasLostParts(): boolean { return this.blocked || this.bufferPaused; }
    private changed(): void { this.uploader.onPendingChange?.(this.hasLostParts()); }
    private pump(boundary = Number.POSITIVE_INFINITY, retry = false): Promise<void> {
        const endSequence = Math.min(boundary, this.sequence);
        const work = this.chain.then(async () => {
            if (retry) this.blocked = false;
            while (this.active && !this.blocked && this.queue.length && this.queue[0].sequence < endSequence && (retry || this.uploading)) {
                const part = this.queue[0];
                const acknowledge = part.saved && await part.saved;
                let uploaded = false;
                for (let attempt = 1; attempt <= UPLOAD_ATTEMPTS; attempt++) {
                    if (!this.active) break;
                    try {
                        const next = await this.uploader.send(this.kind, part.sequence, part.data, this.recorderId);
                        if (next !== part.sequence + 1) throw new Error("The recording upload position changed. Keep this tab open.");
                        uploaded = true; break;
                    }
                    catch { if (attempt < UPLOAD_ATTEMPTS) await wait(RETRY_DELAY_MILLISECONDS * attempt); }
                }
                if (!uploaded) {
                    this.blocked = true;
                    if (this.active && this.uploader.journal) {
                        this.retryBoundary = boundary;
                        window.clearTimeout(this.retryTimer);
                        this.retryTimer = window.setTimeout(this.reconnect, 15000);
                    }
                    break;
                }
                if (acknowledge) await acknowledge().catch(() => this.uploader.onStorageError?.());
                this.queue.shift();
                this.pendingBytes -= part.data.size;
                if (this.bufferPaused && this.pendingBytes < MAX_PENDING_BYTES / 2) {
                    this.bufferPaused = false;
                    if (!this.capturingBoundary && this.recorder?.state === "paused") this.recorder.resume();
                }
            }
            this.changed();
        });
        this.chain = work.catch(() => { this.blocked = true; this.changed(); });
        return this.chain;
    }
    private async pause(): Promise<void> {
        const recorder = this.recorder;
        if (!recorder || recorder.state !== "recording") return;
        await new Promise<void>((resolve, reject) => {
            const timer = window.setTimeout(() => { recorder.onpause = null; reject(new Error("The browser could not pause recording safely.")); }, EVENT_TIMEOUT_MILLISECONDS);
            recorder.onpause = () => { window.clearTimeout(timer); recorder.onpause = null; resolve(); };
            try { recorder.pause(); } catch (error) { window.clearTimeout(timer); recorder.onpause = null; reject(error); }
        });
    }
    async flushForHandoff(): Promise<void> {
        this.uploading = false;
        this.capturingBoundary = true;
        try {
            await this.pause();
            const recorder = this.recorder;
            if (recorder && recorder.state !== "inactive") await new Promise<void>((resolve, reject) => {
                const timer = window.setTimeout(() => { this.nextData = null; reject(new Error("The browser did not finish the recording chunk.")); }, EVENT_TIMEOUT_MILLISECONDS);
                this.nextData = () => { window.clearTimeout(timer); this.nextData = null; resolve(); };
                try { recorder.requestData(); } catch (error) { window.clearTimeout(timer); this.nextData = null; reject(error); }
            });
            const boundary = this.sequence;
            if (recorder?.state === "paused" && !this.bufferPaused) recorder.resume();
            await this.pump(boundary, true);
            if (this.blocked || this.queue.some((part) => part.sequence < boundary)) throw new Error(UPLOAD_PROBLEM);
        } finally { this.capturingBoundary = false; }
    }
    async resume(): Promise<void> {
        const backlog = this.queue.slice();
        const durable = this.uploader.journal && !this.blocked && !this.bufferPaused
            && (await Promise.all(backlog.map(part => part.saved))).every(Boolean);
        this.uploading = true;
        const upload = this.pump(Number.POSITIVE_INFINITY, true);
        if (!durable) await upload;
        if (this.blocked) throw new Error(UPLOAD_PROBLEM);
        if (this.recorder?.state === "paused" && !this.bufferPaused) this.recorder.resume();
    }
    async discard(): Promise<void> {
        this.detach();
        this.active = false;
        this.uploading = false;
        this.nextData?.();
        this.nextData = null;
        const recorder = this.recorder;
        if (recorder) {
            recorder.ondataavailable = null;
            if (recorder.state !== "inactive") await new Promise<void>((resolve, reject) => {
                const timer = window.setTimeout(() => { recorder.onstop = null; reject(new Error("The browser could not stop recording safely.")); }, EVENT_TIMEOUT_MILLISECONDS);
                recorder.onstop = () => { window.clearTimeout(timer); recorder.onstop = null; resolve(); };
                try { recorder.stop(); } catch (error) { window.clearTimeout(timer); recorder.onstop = null; reject(error); }
            });
        }
        await this.writes;
        await this.chain;
        this.queue = [];
        this.pendingBytes = 0;
        this.blocked = false;
        this.bufferPaused = false;
        this.changed();
    }
    async stopAndFlush(): Promise<void> {
        this.uploading = false;
        const recorder = this.recorder;
        if (recorder && recorder.state !== "inactive") await new Promise<void>((resolve, reject) => {
            const timer = window.setTimeout(() => { recorder.onstop = null; reject(new Error("The browser could not stop recording safely.")); }, EVENT_TIMEOUT_MILLISECONDS);
            recorder.onstop = () => { window.clearTimeout(timer); recorder.onstop = null; resolve(); };
            try { recorder.stop(); } catch (error) { window.clearTimeout(timer); recorder.onstop = null; reject(error); }
        });
        await this.pump(Number.POSITIVE_INFINITY, true);
        if (this.blocked || this.queue.length) throw new Error(UPLOAD_PROBLEM);
        this.detach();
    }
}

export async function startSessionRecorder(stream: MediaStream, uploader: RecordingUploader, kinds: RecordingKinds = { audio: true, video: true }, durationMinutes?: number | null): Promise<SessionRecorder> {
    const audioType = kinds.audio ? supportedType(AUDIO_TYPES) : null;
    const videoType = kinds.video ? supportedType(videoTypes(kinds.audio)) : null;
    if ((kinds.audio && !audioType) || (kinds.video && !videoType)) {
        const error = new Error("This browser cannot record what the interview needs"); error.name = "NotSupportedError"; throw error;
    }
    const mix = kinds.audio ? await createRecordingMix(stream) : null;
    const tracks: TrackRecorder[] = [];
    const trackUploader = { ...uploader, onPendingChange: () => uploader.onPendingChange?.(tracks.some((track) => track.hasLostParts())) };
    try {
        if (audioType) { const audio = new TrackRecorder("AUDIO", trackUploader); tracks.push(audio); await audio.begin(!kinds.video && mix ? mix.audio : new MediaStream(stream.getAudioTracks()), audioType); }
        if (videoType) {
            const video = new TrackRecorder("VIDEO", trackUploader);
            tracks.push(video);
            const camera = kinds.audio && !mix ? stream : new MediaStream([
                ...stream.getVideoTracks(), ...(mix?.audio.getAudioTracks() ?? []),
            ]);
            await video.begin(camera, videoType, videoBitrate(durationMinutes, kinds.audio));
        }
    } catch (error) { await Promise.allSettled(tracks.map((track) => track.discard())); mix?.dispose(); throw error; }
    tracks.forEach((track) => track.activate());
    return {
        flushForHandoff: async () => { await Promise.all(tracks.map((track) => track.flushForHandoff())); },
        resume: async () => { await Promise.all(tracks.map((track) => track.resume())); },
        discard: async () => { try { await Promise.all(tracks.map((track) => track.discard())); } finally { mix?.dispose(); uploader.journal?.release(); } },
        stopAndFlush: async () => { await Promise.all(tracks.map((track) => track.stopAndFlush())); mix?.dispose(); uploader.journal?.release(); },
        hasLostParts: () => tracks.some((track) => track.hasLostParts()),
    };
}
