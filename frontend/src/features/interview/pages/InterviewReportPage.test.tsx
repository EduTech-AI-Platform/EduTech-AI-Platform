import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { InterviewReportContent } from "./InterviewReportPage";
import type { InterviewReport, InterviewReportGateway } from "../api/interview_http.api";

const rubric = { rubric: "r-1", version: 2, title: "Backend interview", criteria: [
  { key: "c-1", name: "Communication", description: "Explains clearly", maxScore: 4, levels: [
    { label: "Weak", min: 0, max: 1.99, description: "" }, { label: "Strong", min: 2, max: 4, description: "" }] },
  { key: "c-2", name: "Technical depth", description: "", maxScore: 6, levels: [] }] };
const ai = { summary: "Solid candidate", strengths: ["Clear"], concerns: ["JVM"], language: "vi", notes: [], criteria: [
  { key: "c-1", score: 3, levelLabel: "Strong", rationale: "Rõ ràng", evidence: [{ quote: "Em có 2 năm", startMs: 64000 }] },
  { key: "c-2", score: 4.5, levelLabel: null, rationale: "Ổn", evidence: [] }] };
const transcript = [{ speaker: "INTERVIEWER", startMs: 0, endMs: 4000, text: "Giới thiệu về bạn" },
  { speaker: "CANDIDATE", startMs: 64000, endMs: 70000, text: "Em có 2 năm làm Java" }];
const base: InterviewReport = { sessionId: "s-1", status: "PENDING_REVIEW", owner: true, reportStatus: "DONE", lastError: null, model: "gemini-2.5-flash",
  generatedAt: "2026-12-09T10:00:00Z", version: 3, language: "vi", rubric, ai, review: null, transcript, media: [], score100: 75, rank: "Experienced", decidedAt: null, autoApproved: false };

function gatewayWith(report: Partial<InterviewReport>, more: Partial<InterviewReportGateway> = {}): InterviewReportGateway {
  return {
    getReport: vi.fn().mockResolvedValue({ ...base, ...report }),
    listInterviewRubrics: vi.fn().mockResolvedValue([{ id: "r-1", title: "Backend interview", criteriaCount: 2 }, { id: "r-2", title: "Frontend interview", criteriaCount: 3 }]),
    attachRubric: vi.fn().mockResolvedValue(undefined),
    saveReview: vi.fn().mockImplementation(async (_id, body) => ({ ...base, ...report, review: { ...ai, ...body }, version: 4 })),
    approve: vi.fn().mockResolvedValue({ ...base, status: "APPROVED", decidedAt: "2026-12-09T11:00:00Z" }),
    reject: vi.fn().mockResolvedValue({ ...base, status: "REJECTED", decidedAt: "2026-12-09T11:00:00Z" }),
    reopen: vi.fn().mockResolvedValue({ ...base, status: "PENDING_REVIEW" }),
    retry: vi.fn().mockResolvedValue(undefined),
    devStart: vi.fn().mockResolvedValue(undefined),
    complete: vi.fn().mockResolvedValue(undefined),
    ...more,
  };
}

function show(gateway: InterviewReportGateway, devTools = false) {
  return render(<MemoryRouter initialEntries={["/interviews/s-1/report"]}><Routes>
    <Route path="/interviews/:interviewId/report" element={<InterviewReportContent gateway={gateway} devTools={devTools} />} />
  </Routes></MemoryRouter>);
}

beforeEach(() => { Element.prototype.scrollIntoView = vi.fn(); });

describe("Interview report page", () => {
  it("lets the owner attach an interview rubric before the interview", async () => {
    const gateway = gatewayWith({ status: "INVITED", reportStatus: null, rubric: null, ai: null, transcript: null, score100: null, rank: null, version: null });
    show(gateway);
    const card = await screen.findByRole("region", { name: "Interview rubric" });
    fireEvent.change(await within(card).findByLabelText("Interview rubric"), { target: { value: "r-2" } });
    fireEvent.click(within(card).getByRole("button", { name: "Attach rubric" }));
    await waitFor(() => expect(gateway.attachRubric).toHaveBeenCalledWith("s-1", "r-2"));
  });

  it("says the AI is grading while the report is being made", async () => {
    show(gatewayWith({ status: "REPORTING", reportStatus: "QUEUED", ai: null, score100: null, rank: null }));
    expect(await screen.findByText(/AI is grading this interview/)).toBeInTheDocument();
  });

  it("shows why grading failed and retries it", async () => {
    const gateway = gatewayWith({ status: "REPORT_FAILED", reportStatus: "FAILED", lastError: "The interviewer has no saved Gemini API key; save one and retry", ai: null });
    show(gateway);
    expect(await screen.findByRole("alert")).toHaveTextContent("no saved Gemini API key");
    fireEvent.click(screen.getByRole("button", { name: "Retry grading" }));
    await waitFor(() => expect(gateway.retry).toHaveBeenCalledWith("s-1"));
  });

  it("shows the AI scores, lets the reviewer change them and previews the total and rank", async () => {
    show(gatewayWith({}));
    const table = await screen.findByRole("table", { name: "Criteria scores" });
    const row = within(table).getByRole("row", { name: /Technical depth/ });
    expect(within(row).getByText("4.5 / 6")).toBeInTheDocument();
    expect(screen.getByText("75 / 100")).toBeInTheDocument();
    expect(screen.getByText("Experienced")).toBeInTheDocument();
    fireEvent.change(within(row).getByLabelText("Reviewer score for Technical depth"), { target: { value: "6" } });
    expect(screen.getByText("90 / 100")).toBeInTheDocument();
    expect(screen.getByText("Proficient")).toBeInTheDocument();
  });

  it("flags a reviewer score above the maximum", async () => {
    show(gatewayWith({}));
    const row = within(await screen.findByRole("table", { name: "Criteria scores" })).getByRole("row", { name: /Technical depth/ });
    fireEvent.change(within(row).getByLabelText("Reviewer score for Technical depth"), { target: { value: "7" } });
    expect(within(row).getByText("Between 0 and 6")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Approve" })).toBeDisabled();
  });

  it("jumps to the transcript when evidence is clicked", async () => {
    show(gatewayWith({}));
    fireEvent.click(await screen.findByRole("button", { name: /01:04/ }));
    const segment = screen.getByText("Em có 2 năm làm Java").closest("li")!;
    expect(segment.scrollIntoView).toHaveBeenCalled();
    expect(segment).toHaveAttribute("data-highlighted", "true");
  });

  it("saves the reviewer's edit and then approves", async () => {
    const gateway = gatewayWith({});
    show(gateway);
    const row = within(await screen.findByRole("table", { name: "Criteria scores" })).getByRole("row", { name: /Technical depth/ });
    fireEvent.change(within(row).getByLabelText("Reviewer score for Technical depth"), { target: { value: "5" } });
    fireEvent.click(screen.getByRole("button", { name: "Approve" }));
    fireEvent.click(within(await screen.findByRole("dialog")).getByRole("button", { name: "Approve" }));
    await waitFor(() => expect(gateway.approve).toHaveBeenCalledWith("s-1"));
    expect(gateway.saveReview).toHaveBeenCalledWith("s-1", expect.objectContaining({ expectedVersion: 3,
      criteria: expect.arrayContaining([expect.objectContaining({ key: "c-2", score: 5 })]) }));
    expect(await screen.findByText(/Approved/)).toBeInTheDocument();
  });

  it("needs a reason to reject", async () => {
    const gateway = gatewayWith({});
    show(gateway);
    fireEvent.click(await screen.findByRole("button", { name: "Reject" }));
    const dialog = screen.getByRole("dialog");
    expect(within(dialog).getByRole("button", { name: "Reject" })).toBeDisabled();
    fireEvent.change(within(dialog).getByLabelText("Reason *"), { target: { value: "Ghi âm hỏng" } });
    fireEvent.click(within(dialog).getByRole("button", { name: "Reject" }));
    await waitFor(() => expect(gateway.reject).toHaveBeenCalledWith("s-1", "Ghi âm hỏng"));
  });

  it("shows an approved report read-only", async () => {
    show(gatewayWith({ status: "APPROVED", decidedAt: "2026-12-09T11:00:00Z" }));
    expect(await screen.findByText("75 / 100")).toBeInTheDocument();
    expect(screen.queryByLabelText("Reviewer score for Technical depth")).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Approve" })).not.toBeInTheDocument();
  });

  it("shows only the status to someone who did not create the interview", async () => {
    show(gatewayWith({ owner: false, ai: null, rubric: null, transcript: null, score100: null, rank: null, version: null }));
    expect(await screen.findByText("Waiting for review")).toBeInTheDocument();
    expect(screen.queryByRole("table")).not.toBeInTheDocument();
    expect(screen.getByText(/Only the person who created this interview/)).toBeInTheDocument();
  });

  it("flags a reviewer score that falls between two rubric levels", async () => {
    const gapped = { ...rubric, criteria: [{ ...rubric.criteria[0], levels: [
      { label: "Weak", min: 0, max: 1, description: "" }, { label: "Strong", min: 2, max: 4, description: "" }] }, rubric.criteria[1]] };
    show(gatewayWith({ rubric: gapped }));
    const row = within(await screen.findByRole("table", { name: "Criteria scores" })).getByRole("row", { name: /Communication/ });
    fireEvent.change(within(row).getByLabelText("Reviewer score for Communication"), { target: { value: "1.5" } });
    expect(within(row).getByText("No rubric level covers this score")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Approve" })).toBeDisabled();
  });

  it("shows the approved result to someone who did not create the interview", async () => {
    show(gatewayWith({ owner: false, status: "APPROVED", ai: null, rubric: null, transcript: null, score100: 88, rank: "Proficient", version: null,
      decidedAt: "2026-12-09T11:00:00Z" }));
    expect(await screen.findByText("88 / 100")).toBeInTheDocument();
    expect(screen.getByText("Proficient")).toBeInTheDocument();
  });

  it("shows no score for a rejected report", async () => {
    show(gatewayWith({ status: "REJECTED", decidedAt: "2026-12-09T11:00:00Z", score100: null, rank: null }));
    expect(await screen.findByText("Rejected")).toBeInTheDocument();
    expect(screen.queryByText(/\/ 100$/)).not.toBeInTheDocument();
  });

  it("lets the owner attach a rubric when grading failed because there was none", async () => {
    show(gatewayWith({ status: "REPORT_FAILED", reportStatus: "FAILED", rubric: null, ai: null, score100: null, rank: null,
      lastError: "No interview rubric is attached to this session; attach one and retry" }));
    expect(await screen.findByRole("region", { name: "Interview rubric" })).toBeInTheDocument();
  });

  it("keeps the rubric of a failed report that already had one", async () => {
    show(gatewayWith({ status: "REPORT_FAILED", reportStatus: "FAILED", ai: null, score100: null, rank: null, lastError: "Gemini is down" }));
    expect(await screen.findByRole("alert")).toBeInTheDocument();
    expect(screen.queryByRole("region", { name: "Interview rubric" })).not.toBeInTheDocument();
  });

  it("marks an automatically approved report and reopens it for review", async () => {
    const gateway = gatewayWith({ status: "APPROVED", decidedAt: "2026-12-09T11:00:00Z", autoApproved: true });
    show(gateway);
    expect(await screen.findByText("Approved automatically")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Reopen for review" }));
    fireEvent.click(within(screen.getByRole("dialog")).getByRole("button", { name: "Reopen" }));
    await waitFor(() => expect(gateway.reopen).toHaveBeenCalledWith("s-1"));
    expect(await screen.findByRole("button", { name: "Approve" })).toBeInTheDocument();
  });

  it("does not offer to reopen a report someone approved by hand", async () => {
    show(gatewayWith({ status: "APPROVED", decidedAt: "2026-12-09T11:00:00Z", autoApproved: false }));
    expect(await screen.findByText("75 / 100")).toBeInTheDocument();
    expect(screen.queryByText("Approved automatically")).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Reopen for review" })).not.toBeInTheDocument();
  });

  it("explains why a report was held for review", async () => {
    show(gatewayWith({ ai: { ...ai, notes: ["The recording could not be used; graded from the transcript only"] } }));
    expect(await screen.findByText("Held for review because the AI flagged:")).toBeInTheDocument();
    expect(screen.getByText(/graded from the transcript only/)).toBeInTheDocument();
  });

  it("keeps the reason a report was held after the reviewer saved an edit", async () => {
    const note = "The recording could not be used; graded from the transcript only";
    show(gatewayWith({ ai: { ...ai, notes: [note] }, review: { ...ai, notes: [] } }));
    expect(await screen.findByText("Held for review because the AI flagged:")).toBeInTheDocument();
    expect(screen.getByText(note)).toBeInTheDocument();
  });

  it("keeps the report when a background refresh fails and shows the result once it succeeds", async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    try {
      const grading = { ...base, status: "REPORTING" as const, reportStatus: "QUEUED", ai: null, score100: null, rank: null };
      const getReport = vi.fn()
        .mockResolvedValueOnce(grading)
        .mockRejectedValueOnce(new Error("Network Error"))
        .mockResolvedValueOnce({ ...base, status: "APPROVED", decidedAt: "2026-12-09T11:00:00Z", autoApproved: true });
      show(gatewayWith({}, { getReport }));
      expect(await screen.findByText(/AI is grading this interview/)).toBeInTheDocument();
      await vi.advanceTimersByTimeAsync(10000);
      await waitFor(() => expect(getReport).toHaveBeenCalledTimes(2));
      expect(screen.getByText(/AI is grading this interview/)).toBeInTheDocument();
      await vi.advanceTimersByTimeAsync(10000);
      expect(await screen.findByText("Approved automatically")).toBeInTheDocument();
      expect(screen.queryByRole("alert")).not.toBeInTheDocument();
    } finally {
      vi.useRealTimers();
    }
  });

  it("offers to try again when the report could not be loaded", async () => {
    const getReport = vi.fn().mockRejectedValueOnce(new Error("Network Error")).mockResolvedValueOnce(base);
    show(gatewayWith({}, { getReport }));
    expect(await screen.findByRole("alert")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Try again" }));
    expect(await screen.findByRole("table", { name: "Criteria scores" })).toBeInTheDocument();
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  });

  it("does not resend an old version when approving again after the edit was saved but approval failed", async () => {
    const approve = vi.fn()
      .mockRejectedValueOnce(new Error("Network Error"))
      .mockResolvedValueOnce({ ...base, status: "APPROVED", decidedAt: "2026-12-09T11:00:00Z" });
    const gateway = gatewayWith({}, { approve });
    show(gateway);
    const row = within(await screen.findByRole("table", { name: "Criteria scores" })).getByRole("row", { name: /Technical depth/ });
    fireEvent.change(within(row).getByLabelText("Reviewer score for Technical depth"), { target: { value: "5" } });
    fireEvent.click(screen.getByRole("button", { name: "Approve" }));
    fireEvent.click(within(await screen.findByRole("dialog")).getByRole("button", { name: "Approve" }));
    await waitFor(() => expect(approve).toHaveBeenCalledTimes(1));
    await waitFor(() => expect(within(screen.getByRole("dialog")).getByRole("button", { name: "Approve" })).toBeEnabled());
    expect(screen.getByLabelText("Reviewer score for Technical depth")).toHaveValue("5");
    fireEvent.click(within(screen.getByRole("dialog")).getByRole("button", { name: "Approve" }));
    await waitFor(() => expect(approve).toHaveBeenCalledTimes(2));
    expect(gateway.saveReview).toHaveBeenCalledTimes(1);
    expect(await screen.findByText(/Approved/)).toBeInTheDocument();
  });

  it("hides the dev tools unless they are enabled", async () => {
    const report = { status: "READY" as const, reportStatus: null, ai: null, score100: null, rank: null };
    const { unmount } = show(gatewayWith(report));
    await screen.findByRole("region", { name: "Interview rubric" });
    expect(screen.queryByRole("region", { name: "Developer tools" })).not.toBeInTheDocument();
    unmount();
    const gateway = gatewayWith(report);
    show(gateway, true);
    fireEvent.click(within(await screen.findByRole("region", { name: "Developer tools" })).getByRole("button", { name: "Start interview" }));
    await waitFor(() => expect(gateway.devStart).toHaveBeenCalledWith("s-1"));
  });
});
