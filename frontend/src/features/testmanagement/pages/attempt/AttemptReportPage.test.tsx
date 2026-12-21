import { cleanup, render, screen, within } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import AttemptReportPage from "./AttemptReportPage";
import { getAttemptReport } from "../../api/attemptReport.api";
import type { AttemptReportDTO, ReportSummary } from "../../types/attemptReport";

vi.mock("../../api/attemptReport.api", () => ({ getAttemptReport: vi.fn() }));
vi.mock("../../hooks/useForcedLightTheme", () => ({ useForcedLightTheme: () => {} }));

const summary: ReportSummary = { questionCount: 2, answeredCount: 1, score: 15, maxScore: 30,
  correctCount: 0, partialCount: 1, wrongCount: 0, pendingCount: 0 };
let report: AttemptReportDTO;

beforeEach(() => {
  report = {
    attemptId: "attempt", assessmentId: "exam", assessmentTitle: "Quiz title", candidateName: "Candidate name", attemptNumber: 2,
    startedAt: "2026-11-02T10:00:00Z", submittedAt: "2026-11-02T10:02:05Z", elapsedSeconds: 125,
    scoreVisible: false, answersVisible: false, scoreReleaseAt: null, answersReleaseAt: null,
    scoreStatus: null, score: 85, maxScore: 100, questionCount: 2, answeredCount: 1,
    windowProctoring: { warningCount: 2, totalAwayMillis: 7500 },
    sections: [{ bankId: "bank", bankName: "System Design", summary }],
    difficulties: [{ difficulty: "EASY", summary }],
    questions: [{ id: "q", orderIndex: 0, sectionName: "System Design", difficulty: "EASY", quizType: "SINGLE_CHOICE",
      content: "Question prompt", answerText: null, expectedAnswer: null, explanation: "SECRET explanation",
      options: [{ content: "SECRET correct option", selected: true, correct: true }], points: 30, awarded: 15 }],
  };
  vi.mocked(getAttemptReport).mockImplementation(async () => report);
});
afterEach(() => { cleanup(); vi.clearAllMocks(); });

function show(guest = false) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  render(<QueryClientProvider client={client}><MemoryRouter initialEntries={["/attempts/attempt/report"]}>
    <Routes><Route path="/attempts/:attemptId/report" element={<AttemptReportPage guest={guest} />} /></Routes>
  </MemoryRouter></QueryClientProvider>);
}

it("shows basic information and departure totals but hides both score and answer details", async () => {
  show();
  expect(await screen.findByText("Candidate name")).toBeInTheDocument();
  expect(screen.getByText("Quiz title")).toBeInTheDocument();
  expect(screen.getByText("2m 5s")).toBeInTheDocument();
  expect(screen.getByRole("region", { name: "Window proctoring" })).toHaveTextContent("2 time(s)");
  expect(screen.getByText("0m 7s")).toBeInTheDocument();
  expect(screen.getByText("Not released")).toBeInTheDocument();
  expect(screen.queryByText("SECRET explanation")).not.toBeInTheDocument();
  expect(screen.queryByText("SECRET correct option")).not.toBeInTheDocument();
  expect(screen.queryByRole("columnheader", { name: "Score" })).not.toBeInTheDocument();
  expect(screen.queryByText("85")).not.toBeInTheDocument();
  expect(getAttemptReport).toHaveBeenCalledWith("attempt", false);
});

it("shows weighted section and total scores independently from the answer key", async () => {
  report.scoreVisible = true;
  report.scoreStatus = "REVIEWED";
  show();
  await screen.findByText("Candidate name");
  expect(screen.getByText("85")).toBeInTheDocument();
  const section = screen.getByRole("table", { name: "Section analysis" });
  expect(within(section).getByText("System Design")).toBeInTheDocument();
  expect(within(section).getByText("15 / 30")).toBeInTheDocument();
  expect(screen.queryByText("SECRET correct option")).not.toBeInTheDocument();
});

it("uses guest credentials and can show answers while scores remain hidden", async () => {
  report.answersVisible = true;
  show(true);
  await screen.findByText("SECRET correct option");
  expect(screen.getByText("Correct answer")).toBeInTheDocument();
  expect(screen.getByText("Your choice")).toBeInTheDocument();
  expect(screen.getByText("SECRET explanation")).toBeInTheDocument();
  expect(screen.queryByText(/15 \/ 30 points/)).not.toBeInTheDocument();
  expect(getAttemptReport).toHaveBeenCalledWith("attempt", true);
});

it("displays pending manual grading instead of a final zero", async () => {
  report.scoreVisible = true;
  report.scoreStatus = "PENDING_MANUAL";
  report.score = null;
  show();
  expect(await screen.findByText(/Pending manual grading/)).toBeInTheDocument();
  expect(screen.getAllByText("Pending").length).toBeGreaterThan(0);
});

it("shows the authorization error without rendering a report", async () => {
  vi.mocked(getAttemptReport).mockRejectedValue(new Error("Attempt not found"));
  show();
  expect(await screen.findByRole("alert")).toHaveTextContent(/Could not load|Attempt not found/);
  expect(screen.queryByRole("table")).not.toBeInTheDocument();
});

it("renders submitted coding source as text without exposing quiz answer keys", async () => {
  report.answersVisible = true;
  report.questions[0] = { ...report.questions[0], type: "CODING", quizType: null, language: "JAVA",
    answerText: "class Main {\n  // <script>alert(1)</script>\n}", expectedAnswer: "SECRET solution" };
  show(true);
  expect(await screen.findByText("Your code · JAVA")).toBeInTheDocument();
  expect(document.querySelector("pre code")?.textContent).toContain("<script>alert(1)</script>");
  expect(document.querySelector("pre script")).toBeNull();
  expect(screen.queryByText("SECRET solution")).not.toBeInTheDocument();
  expect(screen.queryByText("SECRET explanation")).not.toBeInTheDocument();
  expect(screen.queryByText("SECRET correct option")).not.toBeInTheDocument();
});

it("hides coding source when answer visibility is off", async () => {
  report.questions[0] = { ...report.questions[0], type: "CODING", language: "JAVA", answerText: "SECRET source" };
  show();
  await screen.findByText("Candidate name");
  expect(screen.queryByText("SECRET source")).not.toBeInTheDocument();
  expect(document.querySelector("pre code")).toBeNull();
});
