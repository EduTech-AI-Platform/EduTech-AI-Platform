import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import {
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { toast } from "sonner";
import { ReviewDetailContent } from "./ReviewDetailPage";
import { createAssignedReviewsPreviewGateway } from "../../api/assigned_reviews_preview.api";
import type { ReviewScoringPreviewGateway } from "../../types/review_scoring";

const ID = "demo-review-oop";
function show(gateway = createAssignedReviewsPreviewGateway(), live = false, approvalReason?: string) {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  const view = render(
    <QueryClientProvider client={client}>
      <ReviewDetailContent
        assignmentId={ID}
        approvalReason={approvalReason}
        live={live}
        gateway={gateway}
        onBack={vi.fn()}
      />
    </QueryClientProvider>,
  );
  return { ...view, gateway };
}
function score(values: string[]) {
  values.forEach((_, index) => fireEvent.change(screen.getByLabelText(new RegExp(`^Criterion comment ${index + 1}`)), { target: { value: "Reasoned feedback" } }));
  values.forEach((value, index) =>
    fireEvent.change(
      screen.getByLabelText(new RegExp(`^Criterion score ${index + 1}`)),
      { target: { value } },
    ),
  );
}
async function fillAll() {
  await screen.findByRole("heading", { name: /Rubric for Question/ });
  score(["0", "0", "0"]);
  fireEvent.click(screen.getByRole("button", { name: /^Question 2/ }));
  score(["4,25", "2.25", "1"]);
  fireEvent.click(screen.getByRole("button", { name: /^Question 3/ }));
  score(["5", "3", "1"]);
}
function confirm() {
  fireEvent.click(screen.getByRole("button", { name: "Submit all reviews" }));
  fireEvent.click(
    within(screen.getByRole("dialog")).getByRole("button", {
      name: "Confirm submission",
    }),
  );
}

describe("Review detail scoring preview", () => {
  it("scrolls overflowing questions and brings the selected question into view", async () => {
    show();
    await screen.findByRole("heading", { name: /Rubric for Question/ });
    const question = screen.getByRole("button", { name: /^Question 3/ });
    const strip = question.parentElement!;
    Object.defineProperties(strip, { clientWidth: { value: 300 }, scrollWidth: { value: 900 } });
    const scrollBy = vi.fn();
    strip.scrollBy = scrollBy;
    vi.spyOn(strip, "getBoundingClientRect").mockReturnValue({ left: 0, right: 300 } as DOMRect);
    vi.spyOn(question, "getBoundingClientRect").mockReturnValue({ left: 600, right: 820 } as DOMRect);
    vi.stubGlobal("matchMedia", vi.fn().mockReturnValue({ matches: false }));
    try {
      fireEvent.scroll(strip);
      expect(screen.getByRole("button", { name: "Scroll questions left" })).toBeDisabled();
      fireEvent.click(screen.getByRole("button", { name: "Scroll questions right" }));
      expect(scrollBy).toHaveBeenLastCalledWith({ left: 240, behavior: "smooth" });
      strip.scrollLeft = 600;
      fireEvent.scroll(strip);
      expect(screen.getByRole("button", { name: "Scroll questions right" })).toBeDisabled();
      expect(screen.getByRole("button", { name: "Scroll questions left" })).toBeEnabled();
      fireEvent.click(question);
      expect(scrollBy).toHaveBeenLastCalledWith({ left: 520, behavior: "auto" });
    } finally { vi.unstubAllGlobals(); }
  });
  it("shows a full-width submit action on the last question and uses the existing confirmation", async () => {
    const { gateway } = show();
    const send = vi.spyOn(gateway, "submit");
    await screen.findByRole("heading", { name: /Rubric for Question/ });
    expect(screen.queryByRole("button", { name: "Submit all reviews from last question" })).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: /^Question 3/ }));
    expect(screen.getByRole("button", { name: "Submit all reviews from last question" })).toBeDisabled();
    expect(within(screen.getByRole("region", { name: "Question scores" })).getAllByText("0.0")).toHaveLength(3);
    expect(screen.queryByRole("button", { name: /Next question/ })).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: /^Question 1/ }));
    await fillAll();
    const summary = screen.getByRole("region", { name: "Question scores" });
    expect(summary).toHaveTextContent(/Question 1.*0\.0\s*\/ 10\.0/);
    expect(summary).toHaveTextContent(/Question 2.*7\.5\s*\/ 10\.0/);
    expect(summary).toHaveTextContent(/Question 3.*9\.0\s*\/ 10\.0/);
    expect(summary).not.toHaveTextContent("30.0");
    expect(within(summary).getByText("Weighted average")).toBeInTheDocument();
    expect(summary).toHaveTextContent(/5\.5\s*\/ 10\.0/);
    fireEvent.click(screen.getByRole("button", { name: "Submit all reviews from last question" }));
    expect(send).not.toHaveBeenCalled();
    fireEvent.click(within(screen.getByRole("dialog")).getByRole("button", { name: "Confirm submission" }));
    expect(await screen.findByText("Demo review submitted · Read-only")).toBeInTheDocument();
    expect(send).toHaveBeenCalledTimes(1);
    expect(screen.queryByRole("button", { name: "Submit all reviews from last question" })).not.toBeInTheDocument();
  });
  it("requires a nonblank comment for every criterion before submission", async () => {
    const { gateway } = show();
    const send = vi.spyOn(gateway, "submit");
    await fillAll();
    expect(screen.getByRole("button", { name: "Submit all reviews" })).toBeEnabled();
    const comment = screen.getByLabelText(/^Criterion comment 1/);
    expect(comment).toBeRequired();
    expect(comment).toHaveAttribute("maxlength", "2000");
    expect(screen.getAllByText("17/2000 characters")).toHaveLength(3);
    fireEvent.change(comment, { target: { value: "   " } });
    fireEvent.blur(comment);
    expect(screen.getByText("A comment is required for this criterion.")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Submit all reviews" })).toBeDisabled();
    expect(send).not.toHaveBeenCalled();
    fireEvent.change(comment, { target: { value: "Reasoned feedback" } });
    expect(screen.getByRole("button", { name: "Submit all reviews" })).toBeEnabled();
  });
  it("renders cancelled assignments as history even when an upstream form incorrectly allows submission", async () => {
    const gateway = createAssignedReviewsPreviewGateway();
    const form = await gateway.getForm(ID);
    form.assignment.status = "CANCELLED";
    form.canSubmit = true;
    vi.spyOn(gateway, "getForm").mockResolvedValue(form);
    const send = vi.spyOn(gateway, "submit");
    show(gateway);
    expect(
      await screen.findByText("Assignment request cancelled · History only"),
    ).toBeInTheDocument();
    expect(screen.getByLabelText(/^Criterion score 1/)).toHaveAttribute(
      "readonly",
    );
    expect(
      screen.queryByRole("button", { name: "Submit all reviews" }),
    ).not.toBeInTheDocument();
    expect(send).not.toHaveBeenCalled();
  });

  it("keeps scores/comments across questions and requires every criterion of every answer", async () => {
    show();
    await screen.findByRole("heading", { name: /Rubric for Question/ });
    expect(screen.queryByRole("button", { name: "Generate Gemini proposal" })).not.toBeInTheDocument();
    const submit = screen.getByRole("button", { name: "Submit all reviews" });
    expect(submit).toBeDisabled();
    score(["0", "3", "2"]);
    fireEvent.change(screen.getByLabelText(/^Criterion comment 1/), {
      target: { value: "Cần bổ sung giải thích." },
    });
    expect(submit).toBeDisabled();
    fireEvent.click(screen.getByRole("button", { name: /^Question 2/ }));
    expect(screen.getByLabelText(/^Criterion score 1/)).toHaveValue("");
    fireEvent.click(screen.getByRole("button", { name: /^Question 1/ }));
    expect(screen.getByLabelText(/^Criterion score 1/)).toHaveValue("0");
    expect(screen.getByLabelText(/^Criterion comment 1/)).toHaveValue(
      "Cần bổ sung giải thích.",
    );
    fireEvent.change(screen.getByLabelText(/^Criterion score 1/), {
      target: { value: "5.01" },
    });
    expect(screen.getByText("Score must be between 0 and 5.")).toBeInTheDocument();
    expect(submit).toBeDisabled();
  });

  it("submits one batch including zero and decimal scores, locks all fields, and updates the list", async () => {
    const gateway = createAssignedReviewsPreviewGateway();
    const send = vi.spyOn(gateway, "submit");
    const view = show(gateway);
    await fillAll();
    fireEvent.click(
      screen.getByRole("button", { name: "Submit all reviews" }),
    );
    const dialog = screen.getByRole("dialog");
    expect(within(dialog).getByText("0.00 / 10")).toBeInTheDocument();
    expect(within(dialog).getByText("7.50 / 10")).toBeInTheDocument();
    const button = within(dialog).getByRole("button", { name: "Confirm submission" });
    fireEvent.click(button);
    fireEvent.click(button);
    expect(
      await screen.findByText("Demo review submitted · Read-only"),
    ).toBeInTheDocument();
    expect(send).toHaveBeenCalledTimes(1);
    expect(send.mock.calls[0][1].answers).toHaveLength(3);
    expect(send.mock.calls[0][1].answers[0].criteria[0]).toMatchObject({
      score: 0,
      comment: "Reasoned feedback",
    });
    expect(send.mock.calls[0][1].answers[1].criteria[0].score).toBe(4.25);
    expect(screen.getByLabelText(/^Criterion score 1/)).toHaveAttribute(
      "readonly",
    );
    expect((await gateway.load()).assignments[0]).toMatchObject({
      status: "SUBMITTED",
      reviewedAnswers: 3,
    });
    view.unmount();
    show(gateway);
    expect(
      await screen.findByText("Demo review submitted · Read-only"),
    ).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: /^Question 2/ }));
    expect(screen.getByLabelText(/^Criterion score 1/)).toHaveValue("4.25");
  });

  it("retains input and idempotency IDs after submission fails, then retries", async () => {
    const gateway = createAssignedReviewsPreviewGateway();
    const send = vi
      .spyOn(gateway, "submit")
      .mockRejectedValueOnce(new Error("Mất kết nối tạm thời"));
    show(gateway);
    await fillAll();
    fireEvent.change(screen.getByLabelText(/^Criterion comment 1/), {
      target: { value: "Mã rõ ràng." },
    });
    confirm();
    expect(
      await screen.findByText("Review submission failed"),
    ).toBeInTheDocument();
    expect(screen.getByLabelText(/^Criterion score 1/)).toHaveValue("5");
    expect(screen.getByLabelText(/^Criterion comment 1/)).toHaveValue(
      "Mã rõ ràng.",
    );
    confirm();
    expect(
      await screen.findByText("Demo review submitted · Read-only"),
    ).toBeInTheDocument();
    expect(send.mock.calls[0][1]).toEqual(send.mock.calls[1][1]);
  });

  it("uses each answer's own rubric rather than reusing the first answer's maximum", async () => {
    const gateway = createAssignedReviewsPreviewGateway();
    const form = await gateway.getForm(ID);
    form.assignment.answers[1].rubric = {
      versionNumber: 2,
      criteria: [
        {
          id: "one",
          name: "Tiêu chí riêng",
          description: "Toàn bộ yêu cầu",
          maxScore: 10,
        },
      ],
    };
    vi.spyOn(gateway, "getForm").mockResolvedValue(form);
    show(gateway);
    await screen.findByRole("heading", { name: /Rubric for Question/ });
    fireEvent.click(screen.getByRole("button", { name: /^Question 2/ }));
    expect(
      screen.getByRole("heading", { name: "Rubric for Question 2" }),
    ).toBeInTheDocument();
    expect(screen.queryByLabelText(/^Criterion score 2/)).not.toBeInTheDocument();
    score(["10"]);
    expect(screen.queryByText(/Điểm phải từ/)).not.toBeInTheDocument();
  });

  it("blocks an expired assignment and an invalid rubric", async () => {
    const gateway = createAssignedReviewsPreviewGateway();
    const form = await gateway.getForm(ID);
    form.assignment.dueAt = "2020-01-01T00:00:00Z";
    vi.spyOn(gateway, "getForm").mockResolvedValue(form);
    const view = show(gateway);
    expect(
      await screen.findByText(/The review deadline has passed/),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "Submit all reviews" }),
    ).toBeDisabled();
    expect(screen.getByLabelText(/^Criterion score 1/)).toHaveAttribute(
      "readonly",
    );
    view.unmount();
    form.assignment.dueAt = null;
    form.assignment.answers[0].rubric.criteria[0].maxScore = 4;
    show(gateway);
    expect(
      await screen.findByText(/Each question rubric must have valid criteria/),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "Submit all reviews" }),
    ).toBeDisabled();
  });

  it("retries when the form cannot be opened", async () => {
    const gateway: ReviewScoringPreviewGateway =
      createAssignedReviewsPreviewGateway();
    vi.spyOn(gateway, "getForm").mockRejectedValueOnce(
      new Error("Không thể tải"),
    );
    show(gateway);
    expect(
      await screen.findByText("Unable to open review"),
    ).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Retry" }));
    await waitFor(() =>
      expect(
        screen.getByRole("heading", { name: /Rubric for Question/ }),
      ).toBeInTheDocument(),
    );
  });
  it("applies a Gemini proposal as editable input and retains AI provenance on submit", async () => {
    const base = createAssignedReviewsPreviewGateway();
    const form = await base.getForm(ID);
    const proposal = { answers: form.assignment.answers.map(answer => ({ answerId: answer.id, requestId: crypto.randomUUID(), type: "PEER" as const,
      criteria: answer.rubric.criteria.map(item => ({ criterionId: item.id, score: 0, comment: "AI suggestion" })) })) };
    const gateway: ReviewScoringPreviewGateway = { ...base, proposeAi: vi.fn().mockResolvedValue({ draftId: "ai-proposal", review: proposal }),
      submit: vi.fn().mockResolvedValue({ ...form, canSubmit: false, assignment: { ...form.assignment, status: "SUBMITTED" }, approval: { status: "PENDING", reason: null, effectiveResults: [] } }) };
    show(gateway);
    await screen.findByRole("button", { name: "Generate Gemini proposal" });
    expect(screen.getByRole("button", { name: "Generate Gemini proposal" })).toBeEnabled();
    fireEvent.click(screen.getByRole("button", { name: "Grade entire submission with AI" }));
    await waitFor(() => expect(screen.getByLabelText(/^Criterion score 1/)).toHaveValue("0"));
    fireEvent.change(screen.getByLabelText(/^Criterion score 1/), { target: { value: "1.5" } });
    expect(screen.getByText(/AI proposal edited by you/)).toBeInTheDocument();
    confirm();
    expect(await screen.findByText("Instructor approval: PENDING")).toBeInTheDocument();
    expect(gateway.submit).toHaveBeenCalledWith(ID, expect.objectContaining({ aiDraftId: "ai-proposal", answers: expect.arrayContaining([
      expect.objectContaining({ criteria: expect.arrayContaining([expect.objectContaining({ score: 1.5, comment: "AI suggestion" })]) }),
    ]) }));
  });
  it("grades only the current question, preserves other drafts, and offers separate whole-submission AI", async () => {
    const base = createAssignedReviewsPreviewGateway();
    const form = await base.getForm(ID);
    const review = { answers: form.assignment.answers.map(answer => ({ answerId: answer.id, requestId: crypto.randomUUID(), type: "PEER" as const,
      criteria: answer.rubric.criteria.map(item => ({ criterionId: item.id, score: 1, comment: "AI scoped feedback" })) })) };
    const proposeAi = vi.fn().mockResolvedValue({ draftId: "ai-scoped", review });
    show({ ...base, proposeAi });
    await screen.findByLabelText(/^Criterion score 1/);
    fireEvent.change(screen.getByLabelText(/^Criterion score 1/), { target: { value: "2" } });
    fireEvent.change(screen.getByLabelText(/^Criterion comment 1/), { target: { value: "Keep question one manual draft" } });
    fireEvent.click(screen.getByRole("button", { name: "Next question · 2" }));
    fireEvent.click(screen.getByRole("button", { name: "Generate Gemini proposal" }));
    await waitFor(() => expect(proposeAi).toHaveBeenCalledWith(ID, expect.any(String), {}, [form.assignment.answers[0].id, form.assignment.answers[2].id]));
    await waitFor(() => expect(screen.getByLabelText(/^Criterion comment 1/)).toHaveValue("AI scoped feedback"));
    fireEvent.click(screen.getByRole("button", { name: /Question 1 · Essay/ }));
    expect(screen.getByLabelText(/^Criterion score 1/)).toHaveValue("2");
    expect(screen.getByLabelText(/^Criterion comment 1/)).toHaveValue("Keep question one manual draft");
    fireEvent.click(screen.getByRole("button", { name: /Question 3 ·/ }));
    expect(screen.getByLabelText(/^Criterion score 1/)).toHaveValue("");
    fireEvent.click(screen.getByRole("button", { name: "Grade entire submission with AI" }));
    expect(screen.getByRole("dialog")).toHaveTextContent("all rubric-scored questions");
    fireEvent.click(within(screen.getByRole("dialog")).getByRole("button", { name: "Replace with AI proposal" }));
    await waitFor(() => expect(proposeAi).toHaveBeenLastCalledWith(ID, expect.any(String), {}, []));
    await waitFor(() => expect(screen.getByLabelText(/^Criterion score 1/)).toHaveValue("1"));
  });

  it("uses approved instructor results for the header score instead of original student scores", async () => {
    const base = createAssignedReviewsPreviewGateway();
    const form = await base.getForm(ID);
    const results = form.assignment.answers.map(answer => ({ answerId: answer.id, requestId: crypto.randomUUID(), totalScore: 0,
      criteria: answer.rubric.criteria.map(item => ({ criterionId: item.id, score: 0, comment: "Student feedback" })) }));
    const effectiveResults = results.map(answer => ({ ...answer, totalScore: 3,
      criteria: answer.criteria.map(item => ({ ...item, score: 1, comment: "Approved feedback" })) }));
    show({ ...base, getForm: vi.fn().mockResolvedValue({ ...form, results, canSubmit: false,
      assignment: { ...form.assignment, status: "SUBMITTED" }, approval: { status: "APPROVED", reason: "Checked", effectiveResults } }) });
    const summary = await screen.findByLabelText("Overall rubric score");
    expect(summary).toHaveTextContent("3.0/ 10.0");
    expect(summary).toHaveTextContent("Instructor-approved result");
    expect(screen.getByLabelText(/^Criterion score 1/)).toHaveValue("1");
    fireEvent.click(screen.getByRole("button", { name: /Question 3 ·/ }));
    const finalSummary = screen.getByLabelText("Question scores");
    expect(within(finalSummary).getByLabelText("Rubric weighted average")).toHaveTextContent("3.0/ 10.0");
    expect(within(finalSummary).getAllByText("3.0")).toHaveLength(4);
  });

  it("enables AI immediately for an open live assignment without an opt-in checkbox", async () => {
    const base = createAssignedReviewsPreviewGateway();
    const proposeAi = vi.fn();
    show({ ...base, proposeAi }, true);
    const button = await screen.findByRole("button", { name: "Generate Gemini proposal" });
    expect(button).toBeEnabled();
    expect(screen.queryByRole("checkbox", { name: "Chấm bằng AI" })).not.toBeInTheDocument();
    expect(proposeAi).not.toHaveBeenCalled();
  });

  it("approves student criteria individually, preserves locks from AI and approves all at the end", async () => {
    const base = createAssignedReviewsPreviewGateway();
    const form = await base.getForm(ID);
    const studentResults = form.assignment.answers.map(answer => ({ answerId: answer.id, requestId: crypto.randomUUID(), totalScore: 0,
      criteria: answer.rubric.criteria.map(item => ({ criterionId: item.id, score: 0, comment: "Original student feedback" })) }));
    // Even an erroneous AI response must not overwrite an accepted criterion.
    const proposal = { answers: form.assignment.answers.map(answer => ({ answerId: answer.id, requestId: crypto.randomUUID(), type: "PEER" as const,
      criteria: answer.rubric.criteria.map(item => ({ criterionId: item.id, score: 1, comment: "Teacher AI feedback" })) })) };
    const proposeAi = vi.fn().mockResolvedValue({ draftId: "teacher-draft", review: proposal });
    show({ ...base, getForm: vi.fn().mockResolvedValue({ ...form, results: [], studentResults,
      assignment: { ...form.assignment, status: "SUBMITTED", dueAt: "2020-01-01T00:00:00Z" }, editableResults: true, moderation: true, canSubmit: true }), proposeAi });
    const input = await screen.findByLabelText(/^Criterion score 1/);
    expect(input).toHaveValue("");
    expect(screen.getByLabelText(/^Criterion comment 1/)).toHaveValue("");
    expect(screen.queryByRole("button", { name: "Approve all" })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Đồng ý với đánh giá sinh viên" })).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Approve student criterion 1" }));
    expect(input).toHaveValue("");
    expect(input).toHaveAttribute("readonly");
    expect(screen.getByLabelText(/^Criterion comment 1/)).toHaveValue("");
    expect(screen.getByLabelText(/^Criterion score 2/)).toHaveValue("");
    expect(screen.getByLabelText(/^Criterion score 2/)).not.toHaveAttribute("readonly");
    expect(screen.getByRole("button", { name: "Approve student criterion 1" })).toBeDisabled();
    fireEvent.click(screen.getByRole("button", { name: "Generate Gemini proposal" }));
    await waitFor(() => expect(proposeAi).toHaveBeenCalledWith(ID, expect.any(String), { [form.assignment.answers[0].id]: [form.assignment.answers[0].rubric.criteria[0].id] }, form.assignment.answers.slice(1).map(answer => answer.id)));
    await waitFor(() => expect(screen.getByLabelText(/^Criterion score 2/)).toHaveValue("1"));
    expect(input).toHaveValue("");
    expect(screen.getByLabelText(/^Criterion comment 1/)).toHaveValue("");
    expect(screen.getByLabelText(/^Criterion comment 2/)).toHaveValue("Teacher AI feedback");
    for (let question = 0; question < form.assignment.answers.length; question++) {
      for (let criterion = 1; criterion <= 3; criterion++) {
        const button = screen.getByRole("button", { name: `Approve student criterion ${criterion}` });
        if (!button.hasAttribute("disabled")) fireEvent.click(button);
      }
      if (question < 2) fireEvent.click(screen.getByRole("button", { name: `Next question · ${question + 2}` }));
    }
    expect(screen.getByRole("button", { name: "Generate Gemini proposal" })).toBeDisabled();
    expect(screen.getByRole("button", { name: "Approve all" })).toBeEnabled();
    expect(screen.getByLabelText("Student review criterion 1")).toHaveTextContent("Original student feedback");
  });

  it.each([false, true])("passes teacher email choice %s from confirmation through the scoring hook", async sendEmail => {
    const successMessage = vi.spyOn(toast, "success");
    const base = createAssignedReviewsPreviewGateway();
    const form = await base.getForm(ID);
    const studentResults = form.assignment.answers.map(answer => ({ answerId: answer.id, requestId: crypto.randomUUID(), totalScore: 0,
      criteria: answer.rubric.criteria.map(item => ({ criterionId: item.id, score: 0, comment: "Original feedback" })) }));
    const submit = vi.fn().mockResolvedValue({ ...form, canSubmit: false, editableResults: false, moderation: true,
      assignment: { ...form.assignment, status: "SUBMITTED" }, approval: { status: "APPROVED", reason: "Checked", effectiveResults: studentResults } });
    show({ ...base, submit, getForm: vi.fn().mockResolvedValue({ ...form, results: [], studentResults,
      assignment: { ...form.assignment, status: "SUBMITTED" }, editableResults: true, moderation: true, canSubmit: true }) }, true, "Checked");
    await fillAll();
    fireEvent.click(screen.getByRole("button", { name: "Approve all" }));
    const dialog = screen.getByRole("dialog");
    if (sendEmail) fireEvent.click(within(dialog).getByRole("checkbox"));
    fireEvent.click(within(dialog).getByRole("button", { name: "Confirm approval" }));
    await waitFor(() => expect(submit).toHaveBeenCalledOnce());
    const [id, batch] = submit.mock.calls[0];
    expect(id).toBe(ID);
    expect(batch).toMatchObject({ approvalReason: "Checked", sendEmail });
    expect(batch.answers).toHaveLength(3);
    expect(batch.testRecipientEmail).toBeUndefined();
    await waitFor(() => expect(successMessage).toHaveBeenCalledWith("Review approved successfully.", {
      description: "All scores and comments have been saved.", position: "top-right",
      style: { background: "#ecfdf5", color: "#065f46", borderColor: "#a7f3d0" }, duration: 4000,
    }));
    successMessage.mockRestore();
  });

  it("confirms draft replacement and preserves manual input when AI fails", async () => {
    const base = createAssignedReviewsPreviewGateway();
    const proposeAi = vi.fn().mockRejectedValue(new Error("Provider unavailable"));
    show({ ...base, proposeAi });
    await screen.findByLabelText(/^Criterion score 1/);
    score(["4", "2", "1"]);
    fireEvent.change(screen.getByLabelText(/^Criterion comment 1/), { target: { value: "Keep this feedback" } });
    fireEvent.click(screen.getByRole("button", { name: "Generate Gemini proposal" }));
    expect(proposeAi).not.toHaveBeenCalled();
    fireEvent.click(within(screen.getByRole("dialog")).getByRole("button", { name: "Keep current draft" }));
    expect(screen.getByLabelText(/^Criterion score 1/)).toHaveValue("4");
    fireEvent.click(screen.getByRole("button", { name: "Generate Gemini proposal" }));
    fireEvent.click(within(screen.getByRole("dialog")).getByRole("button", { name: "Replace with AI proposal" }));
    expect(await screen.findByText("Provider unavailable")).toBeInTheDocument();
    expect(screen.getByLabelText(/^Criterion score 1/)).toHaveValue("4");
    expect(screen.getByLabelText(/^Criterion comment 1/)).toHaveValue("Keep this feedback");
    expect(screen.getByLabelText(/^Criterion score 1/)).toBeEnabled();
  });

  it.each([true, false])("keeps the whole-page AI loading dialog until completion (success=%s)", async success => {
    let resolveProposal!: (value: { draftId: string; review: { answers: [] } }) => void;
    let rejectProposal!: (error: Error) => void;
    const proposeAi = vi.fn(() => new Promise<{ draftId: string; review: { answers: [] } }>((resolve, reject) => {
      resolveProposal = resolve; rejectProposal = reject;
    }));
    show({ ...createAssignedReviewsPreviewGateway(), proposeAi });
    fireEvent.click(await screen.findByRole("button", { name: "Grade entire submission with AI" }));
    const loading = await screen.findByRole("dialog", { name: "AI grading in progress" });
    expect(within(loading).getByRole("status")).toHaveAttribute("aria-busy", "true");
    fireEvent.keyDown(loading, { key: "Escape" });
    expect(loading).toBeInTheDocument();
    if (success) resolveProposal({ draftId: "whole-ai", review: { answers: [] } });
    else rejectProposal(new Error("Provider unavailable"));
    await waitFor(() => expect(screen.queryByRole("dialog", { name: "AI grading in progress" })).not.toBeInTheDocument());
    expect(screen.getByRole("button", { name: "Grade entire submission with AI" })).toBeEnabled();
  });

  it("locks editing and submission while generating an AI proposal", async () => {
    const base = createAssignedReviewsPreviewGateway();
    let resolveProposal!: (value: { draftId: string; review: { answers: [] } }) => void;
    const proposeAi = vi.fn(() => new Promise<{ draftId: string; review: { answers: [] } }>(resolve => { resolveProposal = resolve; }));
    show({ ...base, proposeAi });
    await screen.findByRole("button", { name: "Generate Gemini proposal" });
    expect(screen.getByRole("button", { name: "Generate Gemini proposal" })).toBeEnabled();
    fireEvent.click(screen.getByRole("button", { name: "Generate Gemini proposal" }));
    await waitFor(() => expect(screen.getByLabelText(/^Criterion score 1/)).toBeDisabled());
    expect(screen.getByRole("button", { name: "Submit all reviews" })).toBeDisabled();
    expect(screen.getByRole("button", { name: "Generating proposal…" })).toBeDisabled();
    resolveProposal({ draftId: "pending-ai", review: { answers: [] } });
    await waitFor(() => expect(screen.getByLabelText(/^Criterion score 1/)).toBeEnabled());
  });

});
