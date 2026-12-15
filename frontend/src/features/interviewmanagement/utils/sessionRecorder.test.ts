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
    constructor(readonly stream: FakeStream, readonly options: { mimeType: string }) {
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

    it("records the audio alone and the video with its sound, each as its own track", async () => {
        const { api } = uploader();

        await startSessionRecorder(new FakeStream() as unknown as MediaStream, api);

        expect(api.start).toHaveBeenCalledWith("AUDIO", expect.stringMatching(/^audio\//));
        expect(api.start).toHaveBeenCalledWith("VIDEO", expect.stringMatching(/^video\//));
        expect(FakeRecorder.all).toHaveLength(2);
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

        expect(sent[0]).toEqual({ kind: "AUDIO", sequence: 7, text: "again" });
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
        await vi.advanceTimersByTimeAsync(RETRY_DELAY_MILLISECONDS * UPLOAD_ATTEMPTS * UPLOAD_ATTEMPTS);
        await flushed;

        expect(recorder.hasLostParts()).toBe(true);
        expect(sent.filter((part) => part.kind === "AUDIO")).toEqual([]);
    });

    it("records only the kinds the policy allows", async () => {
        const audioOnly = uploader();
        await startSessionRecorder(new FakeStream() as unknown as MediaStream, audioOnly.api, { audio: true, video: false });
        expect(audioOnly.api.start).toHaveBeenCalledTimes(1);
        expect(audioOnly.api.start).toHaveBeenCalledWith("AUDIO", expect.any(String));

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
