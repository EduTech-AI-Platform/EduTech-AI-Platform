import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import {
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { ReviewDetailContent } from "./ReviewDetailPage";
import { createAssignedReviewsPreviewGateway } from "../../api/assigned_reviews_preview.api";
import type { ReviewScoringPreviewGateway } from "../../types/review_scoring";

const ID = "demo-review-oop";
function show(gateway = createAssignedReviewsPreviewGateway(), live = false) {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  const view = render(
    <QueryClientProvider client={client}>
      <ReviewDetailContent
        assignmentId={ID}
        live={live}
        gateway={gateway}
        onBack={vi.fn()}
      />
    </QueryClientProvider>,
  );
  return { ...view, gateway };
}
function score(values: string[]) {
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
      comment: null,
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
      screen.getByRole("heading", { name: "Rubric for Question 2: Version 2" }),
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
    fireEvent.click(screen.getByRole("button", { name: "Generate Gemini proposal" }));
    await waitFor(() => expect(screen.getByLabelText(/^Criterion score 1/)).toHaveValue("0"));
    fireEvent.change(screen.getByLabelText(/^Criterion score 1/), { target: { value: "1.5" } });
    expect(screen.getByText(/AI proposal edited by you/)).toBeInTheDocument();
    confirm();
    expect(await screen.findByText("Instructor approval: PENDING")).toBeInTheDocument();
    expect(gateway.submit).toHaveBeenCalledWith(ID, expect.objectContaining({ aiDraftId: "ai-proposal", answers: expect.arrayContaining([
      expect.objectContaining({ criteria: expect.arrayContaining([expect.objectContaining({ score: 1.5, comment: "AI suggestion" })]) }),
    ]) }));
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

  it("lets the instructor correct submitted student scores even after the student deadline", async () => {
    const base = createAssignedReviewsPreviewGateway();
    const form = await base.getForm(ID);
    const results = form.assignment.answers.map(answer => ({ answerId: answer.id, requestId: crypto.randomUUID(), totalScore: 0,
      criteria: answer.rubric.criteria.map(item => ({ criterionId: item.id, score: 0, comment: "Student comment" })) }));
    const gateway: ReviewScoringPreviewGateway = { ...base, getForm: vi.fn().mockResolvedValue({ ...form, results,
      assignment: { ...form.assignment, status: "SUBMITTED", dueAt: "2020-01-01T00:00:00Z" }, editableResults: true, moderation: true, canSubmit: true }) };
    show(gateway);
    const input = await screen.findByLabelText(/^Criterion score 1/);
    expect(input).not.toHaveAttribute("readonly");
    fireEvent.change(input, { target: { value: "2" } });
    expect(input).toHaveValue("2");
    const student = screen.getByLabelText("Student review criterion 1");
    expect(student).toHaveTextContent("Student comment");
    expect(student).toHaveTextContent("0.0");
    expect(within(student).queryByRole("textbox")).not.toBeInTheDocument();
    expect(screen.getAllByText("Đánh giá của giảng viên · Chấm tay / AI")).toHaveLength(3);
    expect(screen.getByRole("button", { name: "Approve" })).toBeEnabled();
  });

  it("keeps original student feedback beside the instructor AI draft", async () => {
    const base = createAssignedReviewsPreviewGateway();
    const form = await base.getForm(ID);
    const results = form.assignment.answers.map(answer => ({ answerId: answer.id, requestId: crypto.randomUUID(), totalScore: 0,
      criteria: answer.rubric.criteria.map(item => ({ criterionId: item.id, score: 0, comment: "Original student reasoning" })) }));
    const proposal = { answers: form.assignment.answers.map(answer => ({ answerId: answer.id, requestId: crypto.randomUUID(), type: "PEER" as const,
      criteria: answer.rubric.criteria.map(item => ({ criterionId: item.id, score: 1, comment: "Teacher AI feedback" })) })) };
    show({ ...base, getForm: vi.fn().mockResolvedValue({ ...form, results, moderation: true, editableResults: true, canSubmit: true }),
      proposeAi: vi.fn().mockResolvedValue({ draftId: "teacher-draft", review: proposal }) });
    fireEvent.click(await screen.findByRole("button", { name: "Generate Gemini proposal" }));
    fireEvent.click(within(screen.getByRole("dialog")).getByRole("button", { name: "Replace with AI proposal" }));
    await waitFor(() => expect(screen.getByLabelText(/^Criterion score 1/)).toHaveValue("1"));
    expect(screen.getByLabelText(/^Criterion comment 1/)).toHaveValue("Teacher AI feedback");
    const original = screen.getByLabelText("Student review criterion 1");
    expect(original).toHaveTextContent("Original student reasoning");
    expect(original).toHaveTextContent("0.0");
    expect(original).not.toHaveTextContent("Teacher AI feedback");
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
