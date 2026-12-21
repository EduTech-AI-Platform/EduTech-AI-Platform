import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, renderHook, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { ReactNode } from "react";
import { interviewApi } from "../api/interview.api";
import { InterviewApiError } from "../api/interview.errors";
import { CANDIDATE_TOKEN_STORAGE_KEY } from "../constants/interview.constants";
import type { CandidateInterview } from "../types/interview.types";
import { useCandidateSession } from "./useCandidateSession";

vi.mock("../api/interview.api", () => ({
    interviewApi: {
        previewInvitation: vi.fn(),
        acceptInvitation: vi.fn(),
        candidateView: vi.fn(),
    },
}));

const oldAccess = "access-a";
const newAccess = "access-b";
const invitation = "invitation-b";
const view = (id: string) => ({ interviewId: id, status: "READY" }) as CandidateInterview;

function mount(token: string | null, onAccepted = vi.fn()) {
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    const wrapper = ({ children }: { children: ReactNode }) => <QueryClientProvider client={client}>{children}</QueryClientProvider>;
    return { ...renderHook(({ invite }) => useCandidateSession(invite, onAccepted), { initialProps: { invite: token }, wrapper }), onAccepted };
}

describe("switching candidate invitations", () => {
    beforeEach(() => {
        vi.clearAllMocks();
        sessionStorage.clear();
        sessionStorage.setItem(CANDIDATE_TOKEN_STORAGE_KEY, oldAccess);
        vi.mocked(interviewApi.previewInvitation).mockResolvedValue({ interviewId: "session-b", status: "INVITED", expiresAt: null });
        vi.mocked(interviewApi.candidateView).mockImplementation(async (token) => view(token === oldAccess ? "session-a" : "session-b"));
        vi.mocked(interviewApi.acceptInvitation).mockResolvedValue({ interviewId: "session-b", status: "READY", accessToken: newAccess, readyExpiresAt: null });
    });

    it("previews a new invitation without opening or discarding the old session", async () => {
        const { result } = mount(invitation);
        await waitFor(() => expect(result.current.preview?.interviewId).toBe("session-b"));
        expect(interviewApi.previewInvitation).toHaveBeenCalledWith(invitation);
        expect(interviewApi.candidateView).not.toHaveBeenCalled();
        expect(sessionStorage.getItem(CANDIDATE_TOKEN_STORAGE_KEY)).toBe(oldAccess);
    });

    it("does not expose cached session A after navigating to invitation B", async () => {
        const { result, rerender } = mount(null);
        await waitFor(() => expect(result.current.interview?.interviewId).toBe("session-a"));
        rerender({ invite: invitation });
        await waitFor(() => expect(result.current.preview?.interviewId).toBe("session-b"));
        expect(result.current.interview).toBeNull();
        expect(sessionStorage.getItem(CANDIDATE_TOKEN_STORAGE_KEY)).toBe(oldAccess);
    });

    it.each([503, 404])("does not show cached session A when the new invitation fails with %s", async (status) => {
        vi.mocked(interviewApi.previewInvitation).mockRejectedValue(new InterviewApiError(status, "Preview failed"));
        const { result, rerender } = mount(null);
        await waitFor(() => expect(result.current.interview?.interviewId).toBe("session-a"));
        rerender({ invite: invitation });
        await waitFor(() => expect(status === 404 ? result.current.invalid : result.current.loadFailed).toBe(true));
        expect(result.current.interview).toBeNull();
        expect(sessionStorage.getItem(CANDIDATE_TOKEN_STORAGE_KEY)).toBe(oldAccess);
    });

    it.each([0, 503, 404, 410])("keeps the old session when the new preview fails with %s", async (status) => {
        vi.mocked(interviewApi.previewInvitation).mockRejectedValue(new InterviewApiError(status, "Preview failed"));
        const { result, onAccepted } = mount(invitation);
        await waitFor(() => expect(status === 404 || status === 410 ? result.current.invalid : result.current.loadFailed).toBe(true));
        expect(sessionStorage.getItem(CANDIDATE_TOKEN_STORAGE_KEY)).toBe(oldAccess);
        expect(onAccepted).not.toHaveBeenCalled();
    });

    it("can retry a temporary preview error without dropping the old session", async () => {
        vi.mocked(interviewApi.previewInvitation).mockRejectedValueOnce(new InterviewApiError(503, "Unavailable"));
        const { result } = mount(invitation);
        await waitFor(() => expect(result.current.loadFailed).toBe(true));
        await act(async () => { await result.current.retryLoad(); });
        await waitFor(() => expect(result.current.preview?.interviewId).toBe("session-b"));
        expect(sessionStorage.getItem(CANDIDATE_TOKEN_STORAGE_KEY)).toBe(oldAccess);
    });

    it("replaces the session only after acceptance, then does not preview the consumed link again", async () => {
        const { result, rerender, onAccepted } = mount(invitation);
        await waitFor(() => expect(result.current.preview?.interviewId).toBe("session-b"));
        act(() => result.current.accept());
        await waitFor(() => expect(result.current.interview?.interviewId).toBe("session-b"));
        expect(sessionStorage.getItem(CANDIDATE_TOKEN_STORAGE_KEY)).toBe(newAccess);
        expect(onAccepted).toHaveBeenCalledTimes(1);
        expect(interviewApi.previewInvitation).toHaveBeenCalledTimes(1);
        rerender({ invite: null });
        await waitFor(() => expect(result.current.interview?.interviewId).toBe("session-b"));
        expect(interviewApi.previewInvitation).toHaveBeenCalledTimes(1);
    });

    it("does not invoke the URL callback or replace the session when acceptance fails", async () => {
        vi.mocked(interviewApi.acceptInvitation).mockRejectedValue(new InterviewApiError(503, "Unavailable"));
        const { result, onAccepted } = mount(invitation);
        await waitFor(() => expect(result.current.preview?.interviewId).toBe("session-b"));
        act(() => result.current.accept());
        await waitFor(() => expect(result.current.problem).toBe("Unavailable"));
        expect(sessionStorage.getItem(CANDIDATE_TOKEN_STORAGE_KEY)).toBe(oldAccess);
        expect(onAccepted).not.toHaveBeenCalled();
    });

    it("resumes the stored session when no invitation is supplied", async () => {
        const { result } = mount(null);
        await waitFor(() => expect(result.current.interview?.interviewId).toBe("session-a"));
        expect(interviewApi.candidateView).toHaveBeenCalledWith(oldAccess);
        expect(interviewApi.previewInvitation).not.toHaveBeenCalled();
    });
});
