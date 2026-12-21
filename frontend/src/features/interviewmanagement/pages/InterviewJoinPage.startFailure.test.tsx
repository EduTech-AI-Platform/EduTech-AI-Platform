import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { CANDIDATE_TOKEN_STORAGE_KEY } from "../constants/interview.constants";
import InterviewJoinPage from "./InterviewJoinPage";

const api = vi.hoisted(() => ({
    candidateQuestion: vi.fn(),
    candidateMediaStart: vi.fn(),
    candidateView: vi.fn(),
}));

vi.mock("../api/interview.api", () => ({ interviewApi: api, isDemoMode: false }));

class FakeStream {
    static lastOpened: FakeStream;
    audio = { kind: "audio", stop: vi.fn() };
    video = { kind: "video", stop: vi.fn() };
    getTracks() { return [this.audio, this.video]; }
    getAudioTracks() { return [this.audio]; }
    getVideoTracks() { return [this.video]; }
}

class FakeRecorder {
    static isTypeSupported = () => true;
    state = "inactive";
    start() { this.state = "recording"; }
    stop() { this.state = "inactive"; }
}

describe("candidate recording startup", () => {
    beforeEach(() => {
        vi.clearAllMocks();
        sessionStorage.setItem(CANDIDATE_TOKEN_STORAGE_KEY, "test-access-token");
        api.candidateView.mockResolvedValue({
            interviewId: "test-session", status: "READY", position: "Audit", questionCount: 3,
            answeredCount: 0, currentQuestion: null, awaitingQuestion: false,
            voiceAvailable: false, dictationAvailable: false,
            consent: { given: true, items: [], recordAudio: true, recordVideo: true },
        });
        api.candidateMediaStart.mockRejectedValue(new Error("recording service unavailable"));
        api.candidateQuestion.mockImplementation(() => new Promise(() => undefined));
        vi.stubGlobal("MediaRecorder", FakeRecorder);
        vi.stubGlobal("MediaStream", FakeStream);
        Object.defineProperty(navigator, "mediaDevices", {
            configurable: true, value: { getUserMedia: vi.fn(async () => {
                FakeStream.lastOpened = new FakeStream();
                return FakeStream.lastOpened;
            }) },
        });
    });

    afterEach(() => { sessionStorage.clear(); vi.unstubAllGlobals(); });

    it("does not start the interview when recording could not start", async () => {
        const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
        render(<QueryClientProvider client={client}><MemoryRouter initialEntries={["/interview/join"]}><InterviewJoinPage /></MemoryRouter></QueryClientProvider>);
        fireEvent.click(await screen.findByRole("button", { name: "Allow camera and microphone" }));
        fireEvent.click(await screen.findByRole("button", { name: "Start the interview" }));

        await waitFor(() => expect(api.candidateMediaStart).toHaveBeenCalled());
        await screen.findByText(/camera or the microphone could not be opened/i);
        expect(api.candidateQuestion).not.toHaveBeenCalled();
        expect(FakeStream.lastOpened.audio.stop).toHaveBeenCalled();
        expect(FakeStream.lastOpened.video.stop).toHaveBeenCalled();
    });

    it("starts without media uploads when the policy permits no recording", async () => {
        api.candidateView.mockResolvedValue({
            interviewId: "test-session", status: "READY", position: "Audit", questionCount: 3,
            answeredCount: 0, currentQuestion: null, awaitingQuestion: false,
            voiceAvailable: false, dictationAvailable: false,
            consent: { given: true, items: [], recordAudio: false, recordVideo: false },
        });
        const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
        render(<QueryClientProvider client={client}><MemoryRouter initialEntries={["/interview/join"]}><InterviewJoinPage /></MemoryRouter></QueryClientProvider>);
        fireEvent.click(await screen.findByRole("button", { name: "Allow microphone" }));
        fireEvent.click(await screen.findByRole("button", { name: "Start the interview" }));

        await waitFor(() => expect(api.candidateQuestion).toHaveBeenCalled());
        expect(api.candidateMediaStart).not.toHaveBeenCalled();
    });

    it("retries the question without starting a second recorder after an AI error", async () => {
        api.candidateMediaStart.mockResolvedValue(0);
        api.candidateQuestion.mockRejectedValueOnce(new Error("temporary failure"))
            .mockImplementationOnce(() => new Promise(() => undefined));
        const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
        render(<QueryClientProvider client={client}><MemoryRouter initialEntries={["/interview/join"]}><InterviewJoinPage /></MemoryRouter></QueryClientProvider>);
        fireEvent.click(await screen.findByRole("button", { name: "Allow camera and microphone" }));
        fireEvent.click(await screen.findByRole("button", { name: "Start the interview" }));
        await waitFor(() => expect(api.candidateQuestion).toHaveBeenCalledTimes(1));
        await waitFor(() => expect(screen.getByRole("button", { name: "Start the interview" })).toBeEnabled());

        fireEvent.click(screen.getByRole("button", { name: "Start the interview" }));
        await waitFor(() => expect(api.candidateQuestion).toHaveBeenCalledTimes(2));
        expect(api.candidateMediaStart).toHaveBeenCalledTimes(2);
    });
});
