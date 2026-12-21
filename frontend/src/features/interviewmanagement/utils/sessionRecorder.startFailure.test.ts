import { afterEach, describe, expect, it, vi } from "vitest";
import { startSessionRecorder, type RecordingUploader } from "./sessionRecorder";

class FakeStream {
    constructor(private readonly tracks: { kind: string }[] = [{ kind: "audio" }, { kind: "video" }]) {}
    getAudioTracks() { return this.tracks.filter(track => track.kind === "audio"); }
    getVideoTracks() { return this.tracks.filter(track => track.kind === "video"); }
}

class FakeRecorder {
    static all: FakeRecorder[] = [];
    static isTypeSupported = () => true;
    static failStop = false;
    state = "inactive";
    ondataavailable: ((event: { data: Blob }) => void) | null = null;
    onstop: (() => void) | null = null;
    constructor() { FakeRecorder.all.push(this); }
    start() { this.state = "recording"; }
    emit(text: string) { this.ondataavailable?.({ data: new Blob([text]) }); }
    stop() {
        if (FakeRecorder.failStop) throw new Error("cleanup failed");
        this.state = "inactive";
        this.emit("last");
        this.onstop?.();
    }
}

afterEach(() => { vi.unstubAllGlobals(); FakeRecorder.all = []; FakeRecorder.failStop = false; });

describe("recording startup failure", () => {
    it("stops the audio recorder if video startup fails", async () => {
        vi.stubGlobal("MediaRecorder", FakeRecorder);
        vi.stubGlobal("MediaStream", FakeStream);
        const failure = new Error("video track failed to start");
        const api: RecordingUploader = {
            start: vi.fn(async kind => {
                if (kind === "VIDEO") throw failure;
                return 0;
            }),
            send: vi.fn(async (_kind, sequence) => sequence + 1),
        };

        await expect(startSessionRecorder(new FakeStream() as unknown as MediaStream, api)).rejects.toBe(failure);
        expect(FakeRecorder.all).toHaveLength(1);
        expect(FakeRecorder.all[0].state).toBe("inactive");
        expect(api.send).not.toHaveBeenCalled();
    });

    it("discards chunks collected while the second track is starting if startup fails", async () => {
        vi.stubGlobal("MediaRecorder", FakeRecorder);
        vi.stubGlobal("MediaStream", FakeStream);
        const failure = new Error("video track failed to start");
        let rejectVideo!: (error: Error) => void;
        let videoStarted!: () => void;
        const videoRequest = new Promise<void>(resolve => { videoStarted = resolve; });
        const api: RecordingUploader = {
            start: vi.fn(kind => kind === "AUDIO" ? Promise.resolve(0) : new Promise((_resolve, reject) => {
                rejectVideo = reject;
                videoStarted();
            })),
            send: vi.fn(async (_kind, sequence) => sequence + 1),
        };

        const starting = startSessionRecorder(new FakeStream() as unknown as MediaStream, api);
        await videoRequest;
        FakeRecorder.all[0].emit("audio before video is ready");
        expect(api.send).not.toHaveBeenCalled();
        rejectVideo(failure);
        await expect(starting).rejects.toBe(failure);
        expect(FakeRecorder.all[0].state).toBe("inactive");
        expect(api.send).not.toHaveBeenCalled();
    });

    it("uploads buffered audio in order once both tracks have started", async () => {
        vi.stubGlobal("MediaRecorder", FakeRecorder);
        vi.stubGlobal("MediaStream", FakeStream);
        let resolveVideo!: (sequence: number) => void;
        let videoStarted!: () => void;
        const videoRequest = new Promise<void>(resolve => { videoStarted = resolve; });
        const api: RecordingUploader = {
            start: vi.fn(kind => kind === "AUDIO" ? Promise.resolve(0) : new Promise(resolve => {
                resolveVideo = resolve;
                videoStarted();
            })),
            send: vi.fn(async (_kind, sequence) => sequence + 1),
        };

        const starting = startSessionRecorder(new FakeStream() as unknown as MediaStream, api);
        await videoRequest;
        FakeRecorder.all[0].emit("first audio chunk");
        expect(api.send).not.toHaveBeenCalled();
        resolveVideo(0);
        const recorder = await starting;
        await recorder.stopAndFlush();
        const audioCalls = vi.mocked(api.send).mock.calls.filter(([kind]) => kind === "AUDIO");
        expect(audioCalls.map(([, sequence]) => sequence)).toEqual([0, 1]);
    });

    it("retains the original startup error even if recorder cleanup fails", async () => {
        vi.stubGlobal("MediaRecorder", FakeRecorder);
        vi.stubGlobal("MediaStream", FakeStream);
        const failure = new Error("video track failed to start");
        FakeRecorder.failStop = true;
        const api: RecordingUploader = {
            start: vi.fn(async kind => {
                if (kind === "VIDEO") throw failure;
                return 0;
            }),
            send: vi.fn(async (_kind, sequence) => sequence + 1),
        };

        await expect(startSessionRecorder(new FakeStream() as unknown as MediaStream, api)).rejects.toBe(failure);
        expect(api.send).not.toHaveBeenCalled();
    });
});
