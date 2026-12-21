import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { RecordingKind } from "../types/interview.types";
import { RETRY_DELAY_MILLISECONDS, startSessionRecorder, UPLOAD_ATTEMPTS, type RecordingUploader } from "./sessionRecorder";

class FakeRecorder {
    static supported = true;
    static all: FakeRecorder[] = [];
    static isTypeSupported = () => FakeRecorder.supported;
    state = "inactive";
    ondataavailable: ((event: { data: Blob }) => void) | null = null;
    onstop: (() => void) | null = null;
    onpause: (() => void) | null = null;
    pause() { this.state = "paused"; this.onpause?.(); }
    resume() { this.state = "recording"; }
    requestData() { this.emit("boundary"); }
    constructor(readonly stream: FakeStream, readonly options: MediaRecorderOptions) {
        FakeRecorder.all.push(this);
    }
    start() {
        this.state = "recording";
    }
    emit(text: string) {
        this.ondataavailable?.({ data: Object.assign(new Blob([text]), { label: text }) });
    }
    stop() {
        this.state = "inactive";
        this.emit("last");
        this.onstop?.();
    }
}

class FakeStream {
    constructor(private readonly tracks: { kind: string }[] = [{ kind: "audio" }, { kind: "video" }]) {}
    getTracks() {
        return this.tracks;
    }
    getAudioTracks() {
        return this.tracks.filter((track) => track.kind === "audio");
    }
    getVideoTracks() {
        return this.tracks.filter((track) => track.kind === "video");
    }
}

function uploader() {
    const sent: { kind: RecordingKind; sequence: number; text: string }[] = [];
    const api: RecordingUploader & { fail: number } = {
        fail: 0,
        start: vi.fn().mockResolvedValue(0),
        send: vi.fn((kind: RecordingKind, sequence: number, data: Blob) => {
            if (kind === "AUDIO" && api.fail > 0) {
                api.fail -= 1;
                return Promise.reject(new Error("offline"));
            }
            sent.push({ kind, sequence, text: (data as Blob & { label: string }).label });
            return Promise.resolve(sequence + 1);
        }),
    };
    return { api, sent };
}

describe("startSessionRecorder", () => {
    beforeEach(() => {
        FakeRecorder.all = [];
        FakeRecorder.supported = true;
        vi.stubGlobal("MediaRecorder", FakeRecorder);
        vi.stubGlobal("MediaStream", FakeStream);
    });
    afterEach(() => {
        vi.unstubAllGlobals();
        vi.useRealTimers();
    });

    it("persists before sending, reconnects in order and removes only confirmed parts", async () => {
        vi.useFakeTimers();
        const { api, sent } = uploader();
        const events: string[] = [];
        const release = vi.fn();
        api.journal = {
            release,
            save: async (_, sequence) => {
                events.push("stored " + sequence);
                return async () => { events.push("ack " + sequence); return undefined; };
            },
        };
        api.fail = UPLOAD_ATTEMPTS;
        const recorder = await startSessionRecorder(new FakeStream() as unknown as MediaStream, api, { audio: true, video: false });
        FakeRecorder.all[0].emit("one");
        FakeRecorder.all[0].emit("two");
        await vi.advanceTimersByTimeAsync(4000);
        expect(events).toEqual(["stored 0", "stored 1"]);
        expect(recorder.hasLostParts()).toBe(true);
        window.dispatchEvent(new Event("online"));
        await vi.advanceTimersByTimeAsync(0);
        expect(sent.map(part => part.sequence)).toEqual([0, 1]);
        expect(events.slice(-2)).toEqual(["ack 0", "ack 1"]);
        await recorder.stopAndFlush();
        expect(events.slice(-2)).toEqual(["stored 2", "ack 2"]);
        expect(release).toHaveBeenCalledOnce();
    });

    it("warns when browser storage is full and keeps uploading from memory", async () => {
        const { api, sent } = uploader();
        api.onStorageError = vi.fn();
        api.journal = { release: vi.fn(), save: async () => { throw new DOMException("Quota exceeded"); } };
        const recorder = await startSessionRecorder(new FakeStream() as unknown as MediaStream, api, { audio: true, video: false });
        await recorder.stopAndFlush();
        expect(api.onStorageError).toHaveBeenCalled();
        expect(sent.map(part => part.text)).toEqual(["last"]);
    });

    it("records the audio alone and the video with its sound, each as its own track", async () => {
        const { api } = uploader();

        await startSessionRecorder(new FakeStream() as unknown as MediaStream, api);

        expect(api.start).toHaveBeenCalledWith("AUDIO", expect.stringMatching(/^audio\//), expect.any(String));
        expect(api.start).toHaveBeenCalledWith("VIDEO", expect.stringMatching(/^video\//), expect.any(String));
        expect(FakeRecorder.all).toHaveLength(2);
    });

    it("prefers H.264 with Opus and budgets both audio streams for longer interviews", async () => {
        await startSessionRecorder(new FakeStream() as unknown as MediaStream, uploader().api, { audio: true, video: true }, 15);
        expect(FakeRecorder.all[1].options).toMatchObject({
            mimeType: "video/webm;codecs=h264,opus",
            audioBitsPerSecond: 64_000, videoBitsPerSecond: 1_500_000,
        });
        await startSessionRecorder(new FakeStream() as unknown as MediaStream, uploader().api, { audio: true, video: true }, 180);
        const longRate = FakeRecorder.all[3].options.videoBitsPerSecond!;
        expect(longRate).toBeGreaterThan(0);
        expect((longRate + 128_000) * 180 * 60 / 8).toBeLessThan(500 * 1024 * 1024);
    });

    it("falls back to VP8 and excludes the microphone for camera-only consent", async () => {
        const supported = vi.spyOn(FakeRecorder, "isTypeSupported").mockImplementation((...args: unknown[]) => String(args[0]).startsWith("video/webm;codecs=vp8"));
        try {
            await startSessionRecorder(new FakeStream() as unknown as MediaStream, uploader().api, { audio: false, video: true });
            expect(FakeRecorder.all[0].options.mimeType).toBe("video/webm;codecs=vp8");
            expect(FakeRecorder.all[0].stream.getAudioTracks()).toHaveLength(0);
        } finally { supported.mockRestore(); }
    });

    it("sends the parts of a track in order and the last part before stopAndFlush returns", async () => {
        const { api, sent } = uploader();
        const recorder = await startSessionRecorder(new FakeStream() as unknown as MediaStream, api);
        const [audio] = FakeRecorder.all;

        audio.emit("one");
        audio.emit("two");
        await recorder.stopAndFlush();

        expect(sent.filter((part) => part.kind === "AUDIO")).toEqual([
            { kind: "AUDIO", sequence: 0, text: "one" },
            { kind: "AUDIO", sequence: 1, text: "two" },
            { kind: "AUDIO", sequence: 2, text: "last" },
        ]);
        expect(recorder.hasLostParts()).toBe(false);
    });

    it("carries on from the part the server expects after a reload", async () => {
        const { api, sent } = uploader();
        api.start = vi.fn().mockResolvedValue(7);
        const recorder = await startSessionRecorder(new FakeStream() as unknown as MediaStream, api);

        FakeRecorder.all[0].emit("again");
        await recorder.stopAndFlush();

        expect(sent.find(part => part.kind === "AUDIO")).toEqual({ kind: "AUDIO", sequence: 7, text: "again" });
    });

    it("tries a failed part again and keeps the order", async () => {
        vi.useFakeTimers();
        const { api, sent } = uploader();
        const recorder = await startSessionRecorder(new FakeStream() as unknown as MediaStream, api);
        api.fail = 1;

        FakeRecorder.all[0].emit("one");
        FakeRecorder.all[0].emit("two");
        const flushed = recorder.stopAndFlush();
        await vi.advanceTimersByTimeAsync(RETRY_DELAY_MILLISECONDS);
        await flushed;

        expect(sent.filter((part) => part.kind === "AUDIO").map((part) => part.text)).toEqual(["one", "two", "last"]);
        expect(recorder.hasLostParts()).toBe(false);
    });

    it("reports lost parts once every attempt failed, and stops sending that track", async () => {
        vi.useFakeTimers();
        const { api, sent } = uploader();
        const recorder = await startSessionRecorder(new FakeStream() as unknown as MediaStream, api);
        api.fail = UPLOAD_ATTEMPTS;

        FakeRecorder.all[0].emit("one");
        const flushed = recorder.stopAndFlush();
        const failed = expect(flushed).rejects.toThrow("Keep this tab open");
        await vi.advanceTimersByTimeAsync(RETRY_DELAY_MILLISECONDS * UPLOAD_ATTEMPTS * UPLOAD_ATTEMPTS);
        await failed;

        expect(recorder.hasLostParts()).toBe(true);
        expect(sent.filter((part) => part.kind === "AUDIO")).toEqual([]);
    });


    it("keeps one container across answers and holds later chunks until the answer succeeds", async () => {
        const { api, sent } = uploader();
        const recorder = await startSessionRecorder(new FakeStream() as unknown as MediaStream, api);
        FakeRecorder.all[0].emit("answer-one");
        await recorder.flushForHandoff();
        const atBoundary = sent.length;
        FakeRecorder.all[0].emit("while-answer-is-pending");
        await Promise.resolve();
        expect(sent).toHaveLength(atBoundary);
        expect(FakeRecorder.all[0].state).toBe("recording");
        await recorder.resume();
        expect(sent.some(part => part.text === "while-answer-is-pending")).toBe(true);
        await recorder.flushForHandoff();
        expect(api.start).toHaveBeenCalledTimes(2);
        expect(FakeRecorder.all).toHaveLength(2);
        await recorder.discard();
    });

    it("resumes playback after local persistence while the next upload is pending", async () => {
        const { api } = uploader();
        const acknowledge = vi.fn().mockResolvedValue(undefined);
        api.journal = { save: vi.fn().mockResolvedValue(acknowledge), release: vi.fn() };
        const recorder = await startSessionRecorder(new FakeStream() as unknown as MediaStream, api);
        await recorder.flushForHandoff();
        acknowledge.mockClear();
        let finish!: () => void;
        vi.mocked(api.send).mockClear().mockImplementationOnce((_kind: RecordingKind, sequence: number) =>
            new Promise<number>(resolve => { finish = () => resolve(sequence + 1); }));
        FakeRecorder.all[0].emit("during-handoff");
        await recorder.resume();
        expect(acknowledge).not.toHaveBeenCalled();
        await vi.waitFor(() => expect(api.send).toHaveBeenCalledOnce());
        finish();
        await vi.waitFor(() => expect(acknowledge).toHaveBeenCalledOnce());
        await recorder.discard();
    });

    it("does not wait for newer chunks while resuming after an AI capacity pause", async () => {
        const { api } = uploader();
        const recorder = await startSessionRecorder(new FakeStream() as unknown as MediaStream, api);
        await recorder.flushForHandoff();
        let releaseFirst!: () => void;
        let releaseTail!: () => void;
        vi.mocked(api.send).mockClear()
            .mockImplementationOnce((_, sequence) => new Promise<number>(resolve => { releaseFirst = () => resolve(sequence + 1); }))
            .mockImplementationOnce((_, sequence) => new Promise<number>(resolve => { releaseTail = () => resolve(sequence + 1); }));
        FakeRecorder.all[0].emit("before-resume");
        let resumed = false;
        const resume = recorder.resume().then(() => { resumed = true; });
        await vi.waitFor(() => expect(api.send).toHaveBeenCalledOnce());
        FakeRecorder.all[0].emit("after-resume");
        releaseFirst();
        await vi.waitFor(() => expect(api.send).toHaveBeenCalledTimes(2));
        const finishedBeforeTail = resumed;
        releaseTail();
        await resume;
        await recorder.discard();
        expect(finishedBeforeTail).toBe(true);
    });

    it("retains exhausted uploads for explicit retry without skipping a sequence", async () => {
        vi.useFakeTimers();
        const { api, sent } = uploader();
        const recorder = await startSessionRecorder(new FakeStream() as unknown as MediaStream, api);
        api.fail = UPLOAD_ATTEMPTS;
        FakeRecorder.all[0].emit("not-saved-yet");
        const flushing = recorder.flushForHandoff();
        const failed = expect(flushing).rejects.toThrow("Keep this tab open");
        await vi.advanceTimersByTimeAsync(RETRY_DELAY_MILLISECONDS * UPLOAD_ATTEMPTS * UPLOAD_ATTEMPTS);
        await failed;
        expect(recorder.hasLostParts()).toBe(true);
        await recorder.flushForHandoff();
        expect(sent.filter(part => part.kind === "AUDIO").map(part => part.sequence)).toEqual([0, 1, 2]);
        expect(sent.filter(part => part.kind === "AUDIO").map(part => part.text)).toEqual(["not-saved-yet", "boundary", "boundary"]);
        expect(recorder.hasLostParts()).toBe(false);
        await recorder.discard();
    });

    it("retries an acknowledgement lost after storage using the same sequence and data", async () => {
        vi.useFakeTimers();
        const { api } = uploader();
        const sequences: number[] = [];
        api.send = vi.fn(async (_kind, sequence) => {
            sequences.push(sequence);
            if (sequences.length === 1) throw new Error("ack lost");
            return sequence + 1;
        });
        const recorder = await startSessionRecorder(new FakeStream() as unknown as MediaStream, api, { audio: true, video: false });
        FakeRecorder.all[0].emit("stored");
        const flushing = recorder.flushForHandoff();
        await vi.advanceTimersByTimeAsync(RETRY_DELAY_MILLISECONDS);
        await flushing;
        expect(sequences).toEqual([0, 0, 1]);
        await recorder.discard();
    });

    it("does not upload post-barrier tail after the interview has closed", async () => {
        const { api, sent } = uploader();
        const recorder = await startSessionRecorder(new FakeStream() as unknown as MediaStream, api);
        await recorder.flushForHandoff();
        const saved = sent.length;
        FakeRecorder.all[0].emit("after-completion");
        await recorder.discard();
        expect(sent).toHaveLength(saved);
        expect(FakeRecorder.all.every(track => track.state === "inactive")).toBe(true);
    });

    it("records only the kinds the policy allows", async () => {
        const audioOnly = uploader();
        await startSessionRecorder(new FakeStream() as unknown as MediaStream, audioOnly.api, { audio: true, video: false });
        expect(audioOnly.api.start).toHaveBeenCalledTimes(1);
        expect(audioOnly.api.start).toHaveBeenCalledWith("AUDIO", expect.any(String), expect.any(String));

        FakeRecorder.all = [];
        const nothing = uploader();
        const recorder = await startSessionRecorder(new FakeStream() as unknown as MediaStream, nothing.api, { audio: false, video: false });
        await recorder.stopAndFlush();
        expect(nothing.api.start).not.toHaveBeenCalled();
        expect(FakeRecorder.all).toHaveLength(0);
    });

    it("keeps the voice out of a video that is kept without the audio", async () => {
        await startSessionRecorder(new FakeStream() as unknown as MediaStream, uploader().api, { audio: false, video: true });

        expect(FakeRecorder.all).toHaveLength(1);
        expect(FakeRecorder.all[0].stream.getAudioTracks()).toHaveLength(0);
        expect(FakeRecorder.all[0].stream.getVideoTracks()).toHaveLength(1);
    });

    it("refuses a browser that cannot record both kinds", async () => {
        FakeRecorder.supported = false;

        await expect(startSessionRecorder(new FakeStream() as unknown as MediaStream, uploader().api))
            .rejects.toMatchObject({ name: "NotSupportedError" });
    });
});
