import { render, screen } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { beforeEach, expect, it, vi } from "vitest";
import { loadReceivedReviews } from "../../api/received_review_http.api";
import ReceivedReviewResultsPage from "./ReceivedReviewResultsPage";
vi.mock("../../api/received_review_http.api", () => ({ loadReceivedReviews: vi.fn() }));
vi.mock("../../components/peer-review/ReviewStitchLayout", () => ({ ReviewStitchLayout: ({ children }: { children: React.ReactNode }) => <div>{children}</div> }));
function show() {
  render(<QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}><MemoryRouter initialEntries={["/peer-reviews/results/submission"]}><Routes><Route path="/peer-reviews/results/:submissionId" element={<ReceivedReviewResultsPage />} /></Routes></MemoryRouter></QueryClientProvider>);
}
beforeEach(() => vi.clearAllMocks());
it("shows the owner question, answer and approved criterion feedback without exposing IDs", async () => {
  vi.mocked(loadReceivedReviews).mockResolvedValue([{ type: "PEER", anonymous: true, assessmentTitle: "Java essay",
    questions: [{ answerId: "answer", questionOrder: 1, questionContent: "Explain encapsulation", answerContent: "Private state" }],
    answers: [{ answerId: "answer", totalScore: 8, criteria: [{ criterionId: "criterion", name: "Correctness", maxScore: 10, score: 8, comment: "Instructor-approved feedback" }] }] }]);
  show();
  expect(await screen.findByText("Java essay")).toBeInTheDocument();
  expect(screen.getByText("Explain encapsulation")).toBeInTheDocument();
  expect(screen.getByText("Private state")).toBeInTheDocument();
  expect(screen.getByText("Instructor-approved feedback")).toBeInTheDocument();
  expect(screen.getByText("8.00 / 10")).toBeInTheDocument();
  expect(loadReceivedReviews).toHaveBeenCalledWith("submission");
  expect(screen.queryByText("criterion")).not.toBeInTheDocument();
});
it("shows an access or release error instead of displaying cached sample results", async () => {
  vi.mocked(loadReceivedReviews).mockRejectedValue(new Error("Review results have not been released"));
  show();
  expect(await screen.findByRole("alert")).toHaveTextContent("Review results have not been released");
  expect(screen.getByRole("button", { name: "Retry" })).toBeInTheDocument();
});

it("uses the server approved weighted result and shows the assessment contribution separately", async () => {
  vi.mocked(loadReceivedReviews).mockResolvedValue([{ type: "PEER", anonymous: true, assessmentTitle: "Weighted essay",
    scoreSummary: { reviewScore: 6.67, assessmentContribution: 2.67, assessmentMaximum: 4 },
    questions: [], answers: [{ answerId: "answer", totalScore: 8, criteria: [{ criterionId: "criterion", name: "Correctness", maxScore: 10, score: 8, comment: "Approved" }] }] }]);
  show();
  expect(await screen.findByText("6.67 / 10")).toBeInTheDocument();
  expect(screen.getByText("2.67 / 4.00 points")).toBeInTheDocument();
});
