import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { renderHook, waitFor } from "@testing-library/react";
import type { ReactNode } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { CANDIDATE_TOKEN_STORAGE_KEY } from "../constants/interview.constants";
import { InterviewApiError } from "../api/interview.errors";
import { useCandidateSession } from "./useCandidateSession";

const api = vi.hoisted(() => ({ candidateView: vi.fn(), previewInvitation: vi.fn() }));
vi.mock("../api/interview.api", () => ({ interviewApi: api }));

const oldInterview = {
    interviewId: "interview-A", status: "READY", position: null, questionCount: 3,
    answeredCount: 0, currentQuestion: null, awaitingQuestion: false,
    voiceAvailable: false, dictationAvailable: false,
    consent: { given: false, items: [], recordAudio: false, recordVideo: false },
};

function wrapper() {
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    return function Provider({ children }: { children: ReactNode }) {
        return <QueryClientProvider client={client}>{children}</QueryClientProvider>;
    };
}

describe("a new invitation in the same tab", () => {
    beforeEach(() => {
        vi.clearAllMocks();
        sessionStorage.setItem(CANDIDATE_TOKEN_STORAGE_KEY, "access-A");
        api.candidateView.mockResolvedValue(oldInterview);
    });
    afterEach(() => sessionStorage.clear());

    it("previews invitation B instead of reopening the still-valid session A", async () => {
        api.previewInvitation.mockResolvedValue({ interviewId: "interview-B", status: "INVITED", expiresAt: null });
        const { result } = renderHook(() => useCandidateSession("invite-B"), { wrapper: wrapper() });

        await waitFor(() => expect(api.previewInvitation).toHaveBeenCalledWith("invite-B"));
        await waitFor(() => expect(result.current.preview?.interviewId).toBe("interview-B"));
        expect(result.current.interview?.interviewId).not.toBe("interview-A");
    });

    it("does not discard the still-valid session A when preview of B fails temporarily", async () => {
        api.previewInvitation.mockRejectedValue(new InterviewApiError(503, "Service unavailable"));
        renderHook(() => useCandidateSession("invite-B"), { wrapper: wrapper() });

        await waitFor(() => expect(api.previewInvitation).toHaveBeenCalledWith("invite-B"));
        expect(sessionStorage.getItem(CANDIDATE_TOKEN_STORAGE_KEY)).toBe("access-A");
    });
});
