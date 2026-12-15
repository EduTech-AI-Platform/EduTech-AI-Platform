import { render, screen } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { MemoryRouter } from "react-router-dom";
import { beforeEach, expect, it, vi } from "vitest";
import { CandidatePeoplePanel } from "./CandidatePeoplePanel";
import { loadCandidateReviewAssignments } from "../api/peer_review_http.api";
vi.mock("../api/peer_review_http.api", async importOriginal => ({ ...await importOriginal<typeof import("../api/peer_review_http.api")>(), loadCandidateReviewAssignments: vi.fn() }));
beforeEach(() => vi.clearAllMocks());
function show() {
  render(<QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}><MemoryRouter>
    <CandidatePeoplePanel assessmentId="assessment" links={[]} query={{ q: "", linkId: "", status: "", sort: "RECENT", needsGrading: false, page: 0, size: 10 }}
      data={{ items: [{ linkId: "session", linkName: "Morning", member: { id: "member", email: "student@example.com", fullName: "Student", invitationStatus: "INVITED", attemptsUsed: 1, attemptStatus: "SUBMITTED", finishedAttemptId: "attempt" } }], page: 0, size: 10, total: 1, statusCounts: {}, gradesAvailable: false }} loading={false} onQuery={vi.fn()} onRetry={vi.fn()} />
  </MemoryRouter></QueryClientProvider>);
}
it("shows candidate progress without review actions or allocation requests", () => {
  show();
  expect(screen.getByRole("link", { name: "Student" })).toHaveAttribute("href", "/candidates/assessment/session/member");
  expect(screen.getByText("Submitted")).toBeInTheDocument();
  expect(screen.queryByRole("button", { name: /Review/i })).not.toBeInTheDocument();
  expect(screen.queryByRole("link", { name: "Review" })).not.toBeInTheDocument();
  expect(screen.queryByRole("columnheader", { name: "Review" })).not.toBeInTheDocument();
  expect(loadCandidateReviewAssignments).not.toHaveBeenCalled();
});
