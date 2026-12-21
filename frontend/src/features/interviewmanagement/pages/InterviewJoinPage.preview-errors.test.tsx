import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { InterviewApiError } from "../api/interview.errors";
import { interviewApi } from "../api/interview.api";
import InterviewJoinPage from "./InterviewJoinPage";
import { CANDIDATE_TOKEN_STORAGE_KEY } from "../constants/interview.constants";

vi.mock("../api/interview.api", () => ({
    interviewApi: { previewInvitation: vi.fn(), candidateView: vi.fn() },
    isDemoMode: false,
}));

function openInvitation(path = "/interview/join?token=fixture-token") {
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    render(
        <QueryClientProvider client={client}>
            <MemoryRouter initialEntries={[path]}>
                <InterviewJoinPage />
            </MemoryRouter>
        </QueryClientProvider>,
    );
}

describe("invitation preview errors", () => {
    beforeEach(() => {
        sessionStorage.clear();
        vi.mocked(interviewApi.previewInvitation).mockReset();
        vi.mocked(interviewApi.candidateView).mockReset();
    });

    it.each([0, 503])("reports a temporary load failure for HTTP %s", async (status) => {
        vi.mocked(interviewApi.previewInvitation).mockRejectedValue(new InterviewApiError(status, "Unavailable"));
        openInvitation();

        expect(await screen.findByRole("heading", { name: "We could not load your interview" })).toBeInTheDocument();
        expect(screen.queryByRole("heading", { name: "This link does not work" })).not.toBeInTheDocument();
    });

    it.each([404, 410])("reports an invalid link for HTTP %s", async (status) => {
        vi.mocked(interviewApi.previewInvitation).mockRejectedValue(new InterviewApiError(status, "Link expired or invalid"));
        openInvitation();

        expect(await screen.findByRole("heading", { name: "This link does not work" })).toBeInTheDocument();
        expect(screen.queryByRole("heading", { name: "We could not load your interview" })).not.toBeInTheDocument();
    });

    it("explains a blocked network and retries the same invitation without calling it expired", async () => {
        vi.mocked(interviewApi.previewInvitation)
            .mockRejectedValueOnce(new InterviewApiError(403, "This interview is not available from your network."))
            .mockRejectedValueOnce(new InterviewApiError(503, "Unavailable"));
        openInvitation();
        expect(await screen.findByRole("heading", { name: "This network is not allowed" })).toBeInTheDocument();
        expect(screen.queryByRole("heading", { name: "This link does not work" })).not.toBeInTheDocument();
        fireEvent.click(screen.getByRole("button", { name: "Try again" }));
        await screen.findByRole("heading", { name: "We could not load your interview" });
        expect(interviewApi.previewInvitation).toHaveBeenNthCalledWith(2, "fixture-token");
    });

    it("keeps the accepted access token when a changed network blocks session reload", async () => {
        sessionStorage.setItem(CANDIDATE_TOKEN_STORAGE_KEY, "accepted-access-token");
        vi.mocked(interviewApi.candidateView)
            .mockRejectedValueOnce(new InterviewApiError(403, "This interview is not available from your network."))
            .mockRejectedValueOnce(new InterviewApiError(503, "Unavailable"));
        openInvitation("/interview/join");
        await screen.findByRole("heading", { name: "This network is not allowed" });
        expect(sessionStorage.getItem(CANDIDATE_TOKEN_STORAGE_KEY)).toBe("accepted-access-token");
        fireEvent.click(screen.getByRole("button", { name: "Try again" }));
        await screen.findByRole("heading", { name: "We could not load your interview" });
        expect(interviewApi.candidateView).toHaveBeenNthCalledWith(2, "accepted-access-token");
        expect(sessionStorage.getItem(CANDIDATE_TOKEN_STORAGE_KEY)).toBe("accepted-access-token");
    });
});
