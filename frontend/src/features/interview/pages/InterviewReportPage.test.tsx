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
    getSubject: vi.fn().mockResolvedValue({ candidateName: "Lan Tran", position: "Java Backend", startedAt: "2026-12-09T02:00:00Z" }),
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

const scrollTo = vi.fn();
const result = () => screen.getByRole("region", { name: "Result" });
beforeEach(() => { scrollTo.mockClear(); Element.prototype.scrollIntoView = vi.fn(); Element.prototype.scrollTo = scrollTo as never; });

describe("Interview report page", () => {
  it("keeps the target and observed levels independent of the numerical score during approval", async () => {
    show(gatewayWith({ purpose: "TECHNICAL_INTERVIEW", targetLevel: "FRESHER", enterprise: true,
      rubric: { ...rubric, criteria: rubric.criteria.map(item => ({ ...item, targetLevel: "FRESHER" })) },
      ai: { ...ai, criteria: ai.criteria.map(item => ({ ...item, demonstratedLevel: "JUNIOR", evidence: ai.criteria[0].evidence })) },
    }));
    const context = await screen.findByLabelText("Assessment context");
    expect(within(context).getByText("Fresher")).toBeInTheDocument();
    expect(within(context).getByText("Junior")).toBeInTheDocument();
    expect(screen.queryByText(/Experienced/)).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Approve" }));
    expect(await screen.findByRole("dialog")).toHaveTextContent("75 / 100");
    expect(screen.queryByText(/Experienced/)).toBeNull();
  });

  it("does not infer an overall level from mixed observations or from a high score", async () => {
    show(gatewayWith({ purpose: "TECHNICAL_INTERVIEW", targetLevel: "FRESHER", status: "APPROVED",
      decidedAt: "2026-12-09T11:00:00Z", rank: "Proficient", score100: 92,
      ai: { ...ai, criteria: [{ ...ai.criteria[0], demonstratedLevel: "JUNIOR" }, { ...ai.criteria[1], demonstratedLevel: "MIDDLE" }] },
    }));
    expect(await screen.findByText("Varies by criterion")).toBeInTheDocument();
    expect(screen.queryByText(/Proficient/)).toBeNull();
  });

  it("shows observed ability and requires a manual score without inventing a zero", async () => {
    const gateway = gatewayWith({
      score100: null, rank: null,
      rubric: { ...rubric, criteria: rubric.criteria.map(item => ({ ...item, targetLevel: "FRESHER" })) },
      ai: { ...ai, criteria: [
        { ...ai.criteria[0], demonstratedLevel: "JUNIOR", assistance: "SELF_CORRECTED" },
        { ...ai.criteria[1], score: null, demonstratedLevel: null, assistance: "INSUFFICIENT_EVIDENCE" },
      ] },
    });
    show(gateway);
    const list = await screen.findByRole("list", { name: "Criteria scores" });
    expect(within(list).getByRole("listitem", { name: "Communication" })).toHaveTextContent("Showed Junior, target Fresher · Self-corrected");
    expect(within(list).getByRole("listitem", { name: "Technical depth" })).toHaveTextContent("Target Fresher · Insufficient evidence");
    expect(result()).toHaveTextContent("1 of 2 criteria scored");
    expect(screen.getByText("Still to score: Technical depth")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Approve" })).toBeDisabled();
    const score = screen.getByLabelText("Reviewer score for Technical depth");
    expect(score).toHaveValue("");
    fireEvent.change(score, { target: { value: "4" } });
    expect(screen.getByRole("button", { name: "Save edits" })).toBeDisabled();
    fireEvent.change(screen.getByLabelText("Rationale for Technical depth"), { target: { value: "Verified the deployment example" } });
    fireEvent.click(screen.getByRole("button", { name: "Save edits" }));
    await waitFor(() => expect(gateway.saveReview).toHaveBeenCalledWith("s-1", expect.objectContaining({
      criteria: [
        expect.objectContaining({ demonstratedLevel: "JUNIOR", assistance: "SELF_CORRECTED" }),
        expect.objectContaining({ score: 4, assistance: "INSUFFICIENT_EVIDENCE" }),
      ],
    })));
  });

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

  it("blocks even one unsupported citation, then approves the newly saved version", async () => {
    const gateway = gatewayWith({ enterprise: true, ai: { ...ai, criteria: [
      ai.criteria[0], { ...ai.criteria[1], evidence: [...ai.criteria[0].evidence, { quote: "Giới thiệu về bạn", startMs: 0 }] },
    ] } });
    show(gateway);
    const approve = await screen.findByRole("button", { name: "Approve" });
    expect(approve).toBeDisabled();
    fireEvent.click(screen.getByLabelText("Remove citation 2 for Technical depth"));
    fireEvent.change(screen.getByLabelText("Reason for edits"), { target: { value: "Removed interviewer quote" } });
    fireEvent.click(approve);
    fireEvent.click(within(await screen.findByRole("dialog")).getByRole("button", { name: "Approve" }));
    await waitFor(() => expect(gateway.approve).toHaveBeenCalledWith("s-1", 4));
  });

  it("assesses course outcomes without career ranks or missing-career warnings", async () => {
    show(gatewayWith({ purpose: "COURSE_AUDIT", enterprise: true, rank: null }));
    expect(await screen.findByText("Module learning outcomes (Bloom)")).toBeInTheDocument();
    expect(screen.getByText("75 / 100")).toBeInTheDocument();
    expect(screen.queryByText("Experienced")).toBeNull();
    expect(screen.queryByText(/No single target level/)).toBeNull();
  });

  it("shows practice feedback without official grades or approval", async () => {
    show(gatewayWith({ purpose: "MOCK_INTERVIEW", enterprise: true, status: "PRACTICE_COMPLETED" }));
    expect(await screen.findByText("Coaching session completed")).toBeInTheDocument();
    expect(screen.getByText("Solid candidate")).toBeInTheDocument();
    expect(screen.queryByText("75 / 100")).toBeNull();
    expect(screen.queryByText("AI score")).toBeNull();
    expect(screen.queryByRole("button", { name: "Approve" })).toBeNull();
  });

  it("offers the owner a practice transcript without grading or attachment actions", async () => {
    show(gatewayWith({ enterprise: true, status: "PRACTICE_COMPLETED", ai: null, rubric: null, score100: null, rank: null }));
    expect(await screen.findByText("Coaching session completed")).toBeInTheDocument();
    expect(screen.getByText("Em có 2 năm làm Java")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Approve" })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Retry grading" })).not.toBeInTheDocument();
  });

  it("requires grounded manual scores and a reason when enterprise grading fails", async () => {
    const gateway = gatewayWith({ enterprise: true, targetLevel: "FRESHER", status: "REPORT_FAILED", reportStatus: "FAILED", ai: null, score100: null, rank: null });
    show(gateway);
    await screen.findByLabelText("Reviewer score for Communication");
    for (const { name } of rubric.criteria) {
      fireEvent.change(screen.getByLabelText("Reviewer score for " + name), { target: { value: "3" } });
      fireEvent.change(screen.getByLabelText("Rationale for " + name), { target: { value: "Gave a concrete example" } });
      fireEvent.change(screen.getByLabelText("Evidence for " + name), { target: { value: "0" } });
    }
    fireEvent.change(screen.getByLabelText("Summary"), { target: { value: "Reviewed both criteria" } });
    const save = screen.getByRole("button", { name: "Save edits" });
    expect(save).toBeDisabled();
    fireEvent.change(screen.getByLabelText("Reason for edits"), { target: { value: "Verified transcript" } });
    expect(screen.getByRole("button", { name: "Approve" })).toBeDisabled();
    fireEvent.click(save);
    await waitFor(() => expect(gateway.saveReview).toHaveBeenCalledWith("s-1", expect.objectContaining({
      reason: "Verified transcript", expectedVersion: 3,
      criteria: expect.arrayContaining([expect.objectContaining({ key: "c-1", evidence: [{ quote: "Em có 2 năm làm Java", startMs: 64000 }] })]),
    })));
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
    const table = await screen.findByRole("list", { name: "Criteria scores" });
    const row = within(table).getByRole("listitem", { name: /Technical depth/ });
    expect(within(row).queryByText(/AI gave/)).not.toBeInTheDocument();
    expect(result()).toHaveTextContent("75 / 100");
    expect(result()).toHaveTextContent("Experienced");
    fireEvent.change(within(row).getByLabelText("Reviewer score for Technical depth"), { target: { value: "6" } });
    expect(result()).toHaveTextContent("90 / 100");
    expect(result()).toHaveTextContent("Proficient");
    expect(within(row).getByText(/AI gave 4.5/)).toBeInTheDocument();
  });

  it("names the candidate and still works when their details cannot be loaded", async () => {
    const { unmount } = show(gatewayWith({}));
    expect(await screen.findByRole("heading", { level: 1, name: "Lan Tran" })).toBeInTheDocument();
    expect(screen.getByText(/Java Backend · 9 Dec 2026/)).toBeInTheDocument();
    unmount();
    show(gatewayWith({}, { getSubject: vi.fn().mockRejectedValue(new Error("Network Error")) }));
    expect(await screen.findByRole("heading", { level: 1, name: "Interview report" })).toBeInTheDocument();
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  });

  it("points out a criterion below its target", async () => {
    show(gatewayWith({ rubric: { ...rubric, criteria: rubric.criteria.map(item => ({ ...item, targetLevel: "JUNIOR" })) },
      ai: { ...ai, criteria: [{ ...ai.criteria[0], demonstratedLevel: "FRESHER" }, { ...ai.criteria[1], demonstratedLevel: "JUNIOR" }] } }));
    expect(await screen.findByText("Showed Fresher, target Junior")).toHaveAttribute("data-below", "true");
    expect(screen.getByText("Met the Junior target")).not.toHaveAttribute("data-below");
  });

  it("edits a comment only after asking to, and saves it", async () => {
    const gateway = gatewayWith({});
    show(gateway);
    const row = within(await screen.findByRole("list", { name: "Criteria scores" })).getByRole("listitem", { name: /Communication/ });
    expect(within(row).queryByRole("textbox", { name: /Rationale/ })).not.toBeInTheDocument();
    fireEvent.click(within(row).getByRole("button", { name: "Edit comment for Communication" }));
    fireEvent.change(within(row).getByLabelText("Rationale for Communication"), { target: { value: "Clear answers" } });
    fireEvent.click(screen.getByRole("button", { name: "Save edits" }));
    await waitFor(() => expect(gateway.saveReview).toHaveBeenCalledWith("s-1", expect.objectContaining({
      criteria: expect.arrayContaining([expect.objectContaining({ key: "c-1", rationale: "Clear answers" })]) })));
  });

  it("plays the recording from the evidence and links the transcript back to the criterion", async () => {
    show(gatewayWith({ media: [{ kind: "AUDIO", url: "https://media.example/a.webm", mimeType: "audio/webm", offsetMs: 4000 }] }));
    const player = await screen.findByLabelText<HTMLVideoElement>("Recording of the interview");
    fireEvent.click(screen.getByRole("button", { name: /01:04/ }));
    expect(player.currentTime).toBe(60);
    const segment = screen.getByText("Em có 2 năm làm Java").closest("li")!;
    fireEvent.click(within(segment).getByRole("button", { name: "Communication" }));
    expect(Element.prototype.scrollIntoView).toHaveBeenCalled();
  });

  it("flags a reviewer score above the maximum", async () => {
    show(gatewayWith({}));
    const row = within(await screen.findByRole("list", { name: "Criteria scores" })).getByRole("listitem", { name: /Technical depth/ });
    fireEvent.change(within(row).getByLabelText("Reviewer score for Technical depth"), { target: { value: "7" } });
    expect(within(row).getByText("Between 0 and 6")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Approve" })).toBeDisabled();
  });

  it("jumps to the transcript when evidence is clicked", async () => {
    show(gatewayWith({}));
    fireEvent.click(await screen.findByRole("button", { name: /01:04/ }));
    const segment = screen.getByText("Em có 2 năm làm Java").closest("li")!;
    // Chỉ cuộn khung transcript: trang không được nhảy khỏi tiêu chí đang chấm.
    expect(scrollTo).toHaveBeenCalled();
    expect(segment.scrollIntoView).not.toHaveBeenCalled();
    expect(segment).toHaveAttribute("data-highlighted", "true");
  });

  it("closes the transcript sheet with Escape while the focus is still on the evidence", async () => {
    show(gatewayWith({}));
    const evidence = await screen.findByRole("button", { name: /01:04/ });
    const sheet = screen.getByRole("region", { name: "Recording and transcript" });
    expect(sheet).not.toHaveAttribute("data-open");
    fireEvent.click(evidence);
    expect(sheet).toHaveAttribute("data-open", "true");
    fireEvent.keyDown(evidence, { key: "Escape" });
    expect(sheet).not.toHaveAttribute("data-open");
  });

  it("saves the reviewer's edit and then approves", async () => {
    const gateway = gatewayWith({});
    show(gateway);
    const row = within(await screen.findByRole("list", { name: "Criteria scores" })).getByRole("listitem", { name: /Technical depth/ });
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
    expect(await screen.findByRole("region", { name: "Result" })).toHaveTextContent("75 / 100");
    expect(screen.queryByLabelText("Reviewer score for Technical depth")).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Approve" })).not.toBeInTheDocument();
  });

  it("shows only the status to someone who did not create the interview", async () => {
    show(gatewayWith({ owner: false, ai: null, rubric: null, transcript: null, score100: null, rank: null, version: null }));
    expect(await screen.findByText("Waiting for review")).toBeInTheDocument();
    expect(screen.queryByRole("list", { name: "Criteria scores" })).not.toBeInTheDocument();
    expect(screen.getByText(/Only the person who created this interview/)).toBeInTheDocument();
  });

  it("flags a reviewer score that falls between two rubric levels", async () => {
    const gapped = { ...rubric, criteria: [{ ...rubric.criteria[0], levels: [
      { label: "Weak", min: 0, max: 1, description: "" }, { label: "Strong", min: 2, max: 4, description: "" }] }, rubric.criteria[1]] };
    show(gatewayWith({ rubric: gapped }));
    const row = within(await screen.findByRole("list", { name: "Criteria scores" })).getByRole("listitem", { name: /Communication/ });
    fireEvent.change(within(row).getByLabelText("Reviewer score for Communication"), { target: { value: "1.5" } });
    expect(within(row).getByText("No rubric level covers this score")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Approve" })).toBeDisabled();
  });

  it("shows the approved result to someone who did not create the interview", async () => {
    show(gatewayWith({ owner: false, status: "APPROVED", ai: null, rubric: null, transcript: null, score100: 88, rank: "Proficient", version: null,
      decidedAt: "2026-12-09T11:00:00Z" }));
    expect(await screen.findByText("88 / 100")).toBeInTheDocument();
    expect(screen.getByText("Score band · 75.01–100")).toBeInTheDocument();
    expect(screen.queryByText("Proficient")).toBeNull();
  });

  it("shows no score for a rejected report", async () => {
    show(gatewayWith({ status: "REJECTED", decidedAt: "2026-12-09T11:00:00Z", score100: null, rank: null }));
    expect(await screen.findByText("Rejected")).toBeInTheDocument();
    expect(result()).not.toHaveTextContent("/ 100");
    expect(result()).toHaveTextContent("Solid candidate");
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
    expect(await screen.findByRole("region", { name: "Result" })).toHaveTextContent("75 / 100");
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

  it("retries an initial 503 once without overlapping slow background reads", async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    try {
      const getReport = vi.fn()
        .mockRejectedValueOnce({ response: { status: 503 } })
        .mockResolvedValueOnce({ ...base, status: "REPORTING", reportStatus: "QUEUED", ai: null, score100: null, rank: null })
        .mockReturnValue(new Promise(() => {}));
      show(gatewayWith({}, { getReport }));
      await vi.advanceTimersByTimeAsync(1500);
      expect(await screen.findByText(/AI is grading this interview/)).toBeInTheDocument();
      await vi.advanceTimersByTimeAsync(25000);
      expect(getReport).toHaveBeenCalledTimes(3);
    } finally {
      vi.useRealTimers();
    }
  });

  it("offers to try again when the report could not be loaded", async () => {
    const getReport = vi.fn().mockRejectedValueOnce(new Error("Network Error")).mockResolvedValueOnce(base);
    show(gatewayWith({}, { getReport }));
    expect(await screen.findByRole("alert")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Try again" }));
    expect(await screen.findByRole("list", { name: "Criteria scores" })).toBeInTheDocument();
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  });

  it("does not resend an old version when approving again after the edit was saved but approval failed", async () => {
    const approve = vi.fn()
      .mockRejectedValueOnce(new Error("Network Error"))
      .mockResolvedValueOnce({ ...base, status: "APPROVED", decidedAt: "2026-12-09T11:00:00Z" });
    const gateway = gatewayWith({}, { approve });
    show(gateway);
    const row = within(await screen.findByRole("list", { name: "Criteria scores" })).getByRole("listitem", { name: /Technical depth/ });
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

  it("offers sharing with the candidate only to the owner of an approved report", async () => {
    const shares = { get: vi.fn().mockResolvedValue({ state: "NOT_SHARED", recipientEmail: "a@example.test", sharedAt: null, expiresAt: null }), share: vi.fn(), stop: vi.fn(), open: vi.fn() };
    const page = (report: Partial<InterviewReport>) => render(<MemoryRouter initialEntries={["/interviews/s-1/report"]}><Routes>
      <Route path="/interviews/:interviewId/report" element={<InterviewReportContent gateway={gatewayWith(report)} shares={shares} />} /></Routes></MemoryRouter>);
    const approved = { status: "APPROVED" as const, decidedAt: "2026-12-09T11:00:00Z" };
    const owner = page(approved);
    expect(await screen.findByRole("button", { name: "Share result" })).toBeInTheDocument();
    owner.unmount();
    for (const report of [{}, { ...approved, owner: false }]) {
      const other = page(report);
      await screen.findByRole("heading", { name: "Lan Tran" });
      expect(screen.queryByRole("region", { name: "Candidate result" })).not.toBeInTheDocument();
      other.unmount();
    }
    expect(shares.get).toHaveBeenCalledTimes(1);
  });
});

describe("Review V2", () => {
  it("keeps the API zero visible and requires grounds for a manual mark without evidence", async () => {
    show(gatewayWith({ ai: { ...ai, criteria: [ai.criteria[0], { ...ai.criteria[1], assistance: "INSUFFICIENT_EVIDENCE", score: 0 }] } }));
    const score = await screen.findByLabelText("Reviewer score for Technical depth");
    expect(score).toHaveValue("0");
    fireEvent.change(score, { target: { value: "3,5" } });
    expect(screen.getByRole("button", { name: "Approve" })).toBeDisabled();
    fireEvent.change(screen.getByLabelText("Rationale for Technical depth"), { target: { value: "Đối chiếu bài thực hành" } });
    expect(screen.getByRole("button", { name: "Approve" })).toBeEnabled();
    fireEvent.click(screen.getByRole("button", {name: "Restore AI score"}));
    expect(score).toHaveValue("0");
  });

  it("ignores a draft from an earlier grading run with the same version", async () => {
    sessionStorage.clear();
    const first = show(gatewayWith({}));
    const field = "Reviewer score for Communication";
    fireEvent.change(await screen.findByLabelText(field), { target: { value: "1" } });
    fireEvent.click(screen.getByText("Save draft"));
    first.unmount();
    show(gatewayWith({ generatedAt: "2026-12-15T00:00:00Z" }));
    expect(await screen.findByLabelText(field)).toHaveValue("3");
    sessionStorage.clear();
  });

  it("keeps partial drafts in this tab without sending invalid scores and skips stale versions", async () => {
    const gateway = gatewayWith({});
    const view = show(gateway);
    const field = "Reviewer score for Communication";
    fireEvent.change(await screen.findByLabelText(field), {target:{value:""}});
    fireEvent.click(screen.getByText("Save draft"));
    expect(gateway.saveReview).not.toHaveBeenCalled();
    view.unmount();
    const next = show(gateway);
    expect(await screen.findByLabelText(field)).toHaveValue("");
    next.unmount();
    show(gatewayWith({version:4}));
    expect(await screen.findByLabelText(field)).toHaveValue("3");
    sessionStorage.clear();
  });
});

it("does not leave the mobile transcript sheet open when evidence was clicked on desktop", async () => {
  vi.stubGlobal("innerWidth", 1512);
  try {
    show(gatewayWith({}));
    fireEvent.click(await screen.findByRole("button", { name: /01:04/ }));
    expect(screen.getByRole("region", { name: "Recording and transcript" })).not.toHaveAttribute("data-open");
  } finally {
    vi.unstubAllGlobals();
  }
});
