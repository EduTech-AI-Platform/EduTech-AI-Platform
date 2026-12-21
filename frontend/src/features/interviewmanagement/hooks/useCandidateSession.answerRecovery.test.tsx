import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, renderHook, waitFor } from "@testing-library/react";
import type { ReactNode } from "react";
import { afterEach, expect, it, vi } from "vitest";
import { CANDIDATE_TOKEN_STORAGE_KEY } from "../constants/interview.constants";
import { InterviewApiError } from "../api/interview.errors";
import { useCandidateSession } from "./useCandidateSession";

const api = vi.hoisted(() => ({ candidateTranscribe: vi.fn(), candidateView: vi.fn(), candidateAnswer: vi.fn(), candidateQuestion: vi.fn(), candidateAvailability: vi.fn() }));
vi.mock("../api/interview.api", () => ({ interviewApi: api }));
afterEach(() => sessionStorage.clear());

it("retains the server's next question when resuming evidence uploads fails after a successful answer", async () => {
    sessionStorage.setItem(CANDIDATE_TOKEN_STORAGE_KEY, "access");
    const before = { interviewId: "room", status: "IN_PROGRESS", answeredCount: 0, currentQuestion: { number: 1, text: "First question" } };
    const next = { ...before, voiceProvider: "GEMINI", answeredCount: 1, currentQuestion: { number: 2, text: "Second question", liveWav: "AQI=" } };
    api.candidateView.mockResolvedValueOnce(before).mockResolvedValue(next);
    api.candidateAnswer.mockResolvedValue(next);
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    function Wrapper({ children }: { children: ReactNode }) { return <QueryClientProvider client={client}>{children}</QueryClientProvider>; }
    const { result } = renderHook(() => useCandidateSession(null), { wrapper: Wrapper });
    await waitFor(() => expect(result.current.interview?.currentQuestion?.number).toBe(1));
    await act(async () => {
        await expect(result.current.sendAnswer("My answer", undefined, async () => { throw new Error("Upload resume failed"); })).rejects.toThrow("Upload resume failed");
    });
    await waitFor(() => expect(result.current.interview?.currentQuestion?.number).toBe(2));
    expect(result.current.interview?.answeredCount).toBe(1);
    await expect(result.current.speakQuestion()).resolves.toMatchObject({ type: "audio/wav", size: 2 });
    expect(api.candidateAnswer).toHaveBeenCalledOnce();
});

it("resumes a queued question without posting the saved answer twice", async () => {
    sessionStorage.setItem(CANDIDATE_TOKEN_STORAGE_KEY, "access");
    const before = { interviewId: "room", status: "IN_PROGRESS", answeredCount: 0, currentQuestion: { number: 1, text: "First question" } };
    const next = { ...before, answeredCount: 1, currentQuestion: { number: 2, text: "Second question" } };
    vi.clearAllMocks();
    api.candidateView.mockResolvedValue(before);
    api.candidateAnswer.mockRejectedValueOnce(new InterviewApiError(423, "waiting"));
    api.candidateAvailability.mockResolvedValue({ ready: true, operation: "QUESTION", remainingSeconds: 15 });
    api.candidateQuestion.mockResolvedValue(next);
    const client = new QueryClient();
    function Wrapper({ children }: { children: ReactNode }) { return <QueryClientProvider client={client}>{children}</QueryClientProvider>; }
    const { result } = renderHook(() => useCandidateSession(null), { wrapper: Wrapper });
    await waitFor(() => expect(result.current.interview?.currentQuestion?.number).toBe(1));
    await act(async () => { await result.current.sendAnswer("My answer"); });
    await waitFor(() => expect(result.current.interview?.currentQuestion?.number).toBe(2));
    expect(api.candidateAnswer).toHaveBeenCalledOnce();
    expect(api.candidateQuestion).toHaveBeenCalledOnce();
    expect(result.current.pausedSeconds).toBeNull();
});

it("waits for a slot without recording or repeatedly attempting to reserve it", async () => {
    vi.clearAllMocks();
    sessionStorage.setItem(CANDIDATE_TOKEN_STORAGE_KEY, "access");
    api.candidateView.mockResolvedValue({ status: "READY" });
    api.candidateQuestion.mockRejectedValueOnce(new InterviewApiError(429, "Busy", true))
        .mockResolvedValueOnce({ status: "IN_PROGRESS" });
    api.candidateAvailability.mockResolvedValueOnce({ ready: false }).mockResolvedValueOnce({ ready: true });
    const client = new QueryClient();
    function Wrapper({ children }: { children: ReactNode }) { return <QueryClientProvider client={client}>{children}</QueryClientProvider>; }
    const { result } = renderHook(() => useCandidateSession(null), { wrapper: Wrapper });
    await waitFor(() => expect(result.current.interview?.status).toBe("READY"));
    const recording = { stop: vi.fn().mockResolvedValue(undefined), restart: vi.fn().mockResolvedValue(true) };
    vi.useFakeTimers();
    try {
        await act(async () => {
            result.current.start(recording);
            await vi.advanceTimersByTimeAsync(7000);
        });
        expect(result.current.waitingForSlot).toBe(true);
        expect(recording.stop).toHaveBeenCalledOnce();
        expect(recording.restart).not.toHaveBeenCalled();
        expect(api.candidateQuestion).toHaveBeenCalledOnce();
        await act(async () => { await vi.advanceTimersByTimeAsync(7000); });
        expect(recording.restart).toHaveBeenCalledOnce();
        expect(api.candidateQuestion).toHaveBeenCalledTimes(2);
        expect(result.current.waitingForSlot).toBe(false);
        expect(result.current.interview?.status).toBe("IN_PROGRESS");
    } finally { vi.useRealTimers(); }
});

it("does not retry a non-transient daily limit", async () => {
    vi.clearAllMocks();
    sessionStorage.setItem(CANDIDATE_TOKEN_STORAGE_KEY, "access");
    api.candidateView.mockResolvedValue({ status: "READY" });
    api.candidateQuestion.mockRejectedValueOnce(new InterviewApiError(429, "Daily limit"));
    const client = new QueryClient();
    function Wrapper({ children }: { children: ReactNode }) { return <QueryClientProvider client={client}>{children}</QueryClientProvider>; }
    const { result } = renderHook(() => useCandidateSession(null), { wrapper: Wrapper });
    await waitFor(() => expect(result.current.interview?.status).toBe("READY"));
    act(() => result.current.start({ stop: vi.fn(), restart: vi.fn() }));
    await waitFor(() => expect(result.current.problem).toBe("Daily limit"));
    expect(api.candidateAvailability).not.toHaveBeenCalled();
    expect(api.candidateQuestion).toHaveBeenCalledOnce();
});

const active = { interviewId: "mine", status: "IN_PROGRESS", currentQuestion: { number: 2 }, answeredCount: 1, consent: { given: true } };

async function voiceSession() {
    sessionStorage.setItem(CANDIDATE_TOKEN_STORAGE_KEY, "mine");
    api.candidateView.mockReset().mockResolvedValue(active);
    api.candidateTranscribe.mockReset().mockRejectedValueOnce(new InterviewApiError(500, "Gateway unavailable"));
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    function Wrapper({ children }: { children: ReactNode }) { return <QueryClientProvider client={client}>{children}</QueryClientProvider>; }
    const hook = renderHook(() => useCandidateSession(null), { wrapper: Wrapper });
    await waitFor(() => expect(hook.result.current.interview?.interviewId).toBe("mine"));
    return hook;
}

it("probes the session before resending the same audio once after an outage", async () => {
    const { result } = await voiceSession();
    api.candidateView.mockRejectedValueOnce(new InterviewApiError(502, "offline"));
    api.candidateTranscribe.mockResolvedValue({ text: "Answer" });
    const audio = new Blob(["speech"]);
    await expect(result.current.transcribeAnswer(audio)).resolves.toEqual({ text: "Answer" });
    expect(api.candidateTranscribe).toHaveBeenCalledTimes(2);
    expect(api.candidateTranscribe.mock.calls[1][1]).toBe(audio);
});

it.each([{ ...active, currentQuestion: { number: 3 } }, { ...active, consent: { given: false } },
    { ...active, interviewId: "another" }, { ...active, status: "REPORTING" }])("does not retry stale or unauthorized speech %j", async next => {
    const { result } = await voiceSession();
    api.candidateView.mockResolvedValue(next);
    await expect(result.current.transcribeAnswer(new Blob())).rejects.toThrow("Gateway unavailable");
    expect(api.candidateTranscribe).toHaveBeenCalledOnce();
});

it("stops after one failed retransmission", async () => {
    const { result } = await voiceSession();
    api.candidateTranscribe.mockRejectedValue(new InterviewApiError(503, "Still unavailable"));
    await expect(result.current.transcribeAnswer(new Blob())).rejects.toThrow("Still unavailable");
    expect(api.candidateTranscribe).toHaveBeenCalledTimes(2);
});
