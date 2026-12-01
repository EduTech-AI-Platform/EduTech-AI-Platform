import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import axios from "axios";
import http from "@/shared/api/axios";
import type { ReactNode } from "react";
import SubmittedDemoWorksPage from "./SubmittedDemoWorksPage";

vi.mock("@/shared/api/axios", () => ({ default: { get: vi.fn(), post: vi.fn() } }));
vi.mock("axios", () => ({ default: { get: vi.fn(), post: vi.fn(), isAxiosError: () => false } }));
vi.mock("../../components/peer-review/ReviewStitchLayout", () => ({ ReviewStitchLayout: ({ children }: { children: ReactNode }) => <>{children}</> }));
function show() {
  render(<QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}><SubmittedDemoWorksPage /></QueryClientProvider>);
}
describe("Submitted demo works", () => {
  it("loads actual API responses and switches between attempts without creating reviews", async () => {
    vi.mocked(axios.get).mockResolvedValue({ data: { criteria: [], submissions: ["Alice", "Bob"].map((name, i) => ({ attemptId: String(i), assessmentId: "assessment", assessmentTitle: "Java Essays", candidateName: name, status: "SUBMITTED", submittedAt: "2026-10-29T00:00:00Z", answers: [{ answerId: name, questionOrder: 1, questionContent: "Explain Java", answerContent: name + " saved answer" }] })) } });
    show();
    expect(await screen.findByText("Alice saved answer")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Bob · SUBMITTED" }));
    expect(await screen.findByText("Bob saved answer")).toBeVisible();
    expect(screen.getByText("Alice saved answer")).not.toBeVisible();
    expect(axios.get).toHaveBeenCalledWith("/api/v1/dev/exm012/submissions");
  });
  it("shows API activation instructions on failure without substituting sample answers", async () => {
    vi.mocked(axios.get).mockRejectedValue(new Error("Unavailable"));
    show();
    expect(await screen.findByRole("alert")).toHaveTextContent("app.review.demo-submissions.enabled=true");
    expect(screen.queryByText("Alice saved answer")).not.toBeInTheDocument();
  });
  it("calls backend Gemini for the saved attempt and lets users edit the returned score", async () => {
    vi.mocked(axios.get).mockResolvedValue({ data: { criteria: [{ criterionId: "c1", name: "Accuracy", description: "Rubric", maxScore: 10 }], submissions: [{ attemptId: "attempt-301", assessmentId: "a", assessmentTitle: "Java", candidateName: "Alice", status: "SUBMITTED", submittedAt: "2026-10-29T00:00:00Z", answers: [{ answerId: "answer-311", questionOrder: 1, questionContent: "Question", answerContent: "Database text" }] }] } });
    vi.mocked(http.post).mockResolvedValue({ data: { attemptId: "attempt-301", model: "Gemini model", review: { answers: [{ answerId: "answer-311", criteria: [{ criterionId: "c1", score: 8.5, comment: "Provider feedback" }] }] } } });
    show();
    const generate = await screen.findByRole("button", { name: "Generate Gemini proposal" });
    expect(screen.getByRole("button", { name: "Approve" })).toBeDisabled();
    expect(screen.queryByText(/Chưa có lượt đánh giá của sinh viên/)).not.toBeInTheDocument();
    fireEvent.click(generate);
    await waitFor(() => expect(screen.getByLabelText(/^Criterion score 1/)).toHaveValue("8.5"));
    expect(screen.getByLabelText(/^Criterion comment 1/)).toHaveValue("Provider feedback");
    expect(http.post).toHaveBeenCalledWith("/grading-api/api/v1/dev/exm012/submissions/attempt-301/ai-proposals", {}, { timeout: 55000 });
    fireEvent.change(screen.getByLabelText(/^Criterion score 1/), { target: { value: "7" } });
    expect(screen.getByLabelText(/^Criterion score 1/)).toHaveValue("7");
    expect(screen.getByText(/AI proposal edited by you/)).toBeInTheDocument();
  });

});
