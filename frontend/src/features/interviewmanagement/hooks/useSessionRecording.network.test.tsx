import { act, renderHook } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { interviewApi } from "../api/interview.api";
import { InterviewApiError } from "../api/interview.errors";
import type { RecordingUploader } from "../utils/sessionRecorder";
import { startSessionRecorder } from "../utils/sessionRecorder";
import { useSessionRecording } from "./useSessionRecording";

vi.mock("../api/interview.api", () => ({ interviewApi: { candidateMediaStart: vi.fn(), candidateMediaChunk: vi.fn() } }));
vi.mock("../utils/sessionRecorder", () => ({ startSessionRecorder: vi.fn() }));

let uploader: RecordingUploader;
const recorder = {
    resume: vi.fn(), discard: vi.fn(), stopAndFlush: vi.fn(),
    flushForHandoff: vi.fn(), hasLostParts: () => false,
};

beforeEach(() => {
    vi.clearAllMocks();
    const track = { kind: "audio", readyState: "live", stop: vi.fn() };
    vi.stubGlobal("MediaRecorder", class {});
    vi.stubGlobal("navigator", { mediaDevices: {
        getUserMedia: vi.fn().mockResolvedValue({ getTracks: () => [track], getAudioTracks: () => [track], getVideoTracks: () => [] }),
        enumerateDevices: vi.fn().mockResolvedValue([]),
    } });
    vi.mocked(interviewApi.candidateMediaStart).mockResolvedValue(0);
    vi.mocked(interviewApi.candidateMediaChunk).mockResolvedValue(1);
    recorder.resume.mockResolvedValue(undefined);
    recorder.discard.mockResolvedValue(undefined);
    recorder.flushForHandoff.mockImplementation(() => uploader.send("AUDIO", 0, new Blob(["pending recording"]), "recorder"));
    recorder.stopAndFlush.mockResolvedValue(undefined);
    vi.mocked(startSessionRecorder).mockImplementation(async (_stream, transport) => {
        uploader = transport;
        await transport.start("AUDIO", "audio/webm", "recorder");
        return recorder;
    });
});
afterEach(() => vi.unstubAllGlobals());

it("keeps an existing recorder on upload403 and clears the network block after pending data is saved", async () => {
    const { result } = renderHook(() => useSessionRecording("accepted-token"));
    await act(() => result.current.prepare(false));
    await act(async () => { expect(await result.current.begin({ audio: true, video: false })).toBe(true); });
    const denied = new InterviewApiError(403, "This interview is not available from your network.");
    vi.mocked(interviewApi.candidateMediaChunk).mockRejectedValue(denied);
    await act(async () => { await expect(uploader.send("AUDIO", 0, new Blob(["pending recording"]), "recorder")).rejects.toBe(denied); });
    expect(result.current.networkBlocked).toBe(true);
    expect(recorder.discard).not.toHaveBeenCalled();
    vi.mocked(interviewApi.candidateMediaChunk).mockResolvedValue(1);
    await act(() => result.current.flushForHandoff());
    expect(result.current.networkBlocked).toBe(false);
    expect(startSessionRecorder).toHaveBeenCalledTimes(1);
    expect(interviewApi.candidateMediaChunk).toHaveBeenLastCalledWith("accepted-token", "AUDIO", 0, expect.any(Blob), "recorder");
});

it("distinguishes network-denied media startup from device permission failure", async () => {
    vi.mocked(interviewApi.candidateMediaStart).mockRejectedValue(new InterviewApiError(403, "Network blocked"));
    const { result } = renderHook(() => useSessionRecording("accepted-token"));
    await act(() => result.current.prepare(false));
    await act(async () => { expect(await result.current.begin({ audio: true, video: false })).toBe(false); });
    expect(result.current.networkBlocked).toBe(true);
    expect(result.current.phase).not.toBe("denied");
});

it("stops terminal capture but retains the recorder and pending data when late upload is rejected", async () => {
    const { result } = renderHook(() => useSessionRecording("accepted-token"));
    await act(() => result.current.prepare(false));
    const stream = result.current.stream!;
    await act(async () => { expect(await result.current.begin({ audio: true, video: false })).toBe(true); });
    recorder.stopAndFlush.mockRejectedValue(new InterviewApiError(409, "This interview has ended"));
    await act(async () => { expect(await result.current.stopForTerminal()).toBe(false); });
    expect(result.current.phase).toBe("idle");
    expect(result.current.stream).toBeNull();
    expect(result.current.lostParts).toBe(true);
    expect(stream.getTracks()[0].stop).toHaveBeenCalled();
    expect(recorder.discard).not.toHaveBeenCalled();
    await act(async () => { expect(await result.current.stopForTerminal()).toBe(false); });
    expect(recorder.stopAndFlush).toHaveBeenCalledTimes(2);
    expect(startSessionRecorder).toHaveBeenCalledTimes(1);
});
