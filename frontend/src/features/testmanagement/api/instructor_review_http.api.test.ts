import { beforeEach, describe, expect, it, vi } from "vitest";
import http from "@/shared/api/axios";
import { createInstructorReviewGateway } from "./instructor_review_http.api";
vi.mock("@/shared/api/axios", () => ({ default: { get: vi.fn(), post: vi.fn() } }));

function response(approved: boolean) {
  const original = { answerId: "answer", totalScore: 2, submittedAt: "2026-10-29T00:00:00Z", criteria: [{ criterionId: "criterion", score: 2, comment: "Original student feedback" }] };
  const corrected = { ...original, totalScore: 8, criteria: [{ criterionId: "criterion", score: 8, comment: "Approved teacher feedback" }] };
  return { form: { assignmentId: "assignment", anonymous: true, type: "PEER", assessmentTitle: "Java", dueAt: null, versionNumber: 1,
    progress: { status: "SUBMITTED", totalAnswers: 1, reviewedAnswers: 1 }, reviewRequestIds: { answer: "request" },
    answers: [{ answerId: "answer", questionOrder: 1, answerType: "ESSAY", questionContent: "Question", answerContent: "Answer", language: null, reviewable: true,
      rubric: { canSubmit: false, criteria: [{ criterionId: "criterion", name: "Correctness", description: "Rubric", maxScore: 10, displayOrder: 1 }] } }],
    approval: approved ? { status: "APPROVED", reason: "Checked", effectiveResults: [corrected] } : undefined },
    results: [original], managementVersion: 1, canApprove: !approved };
}
describe("Instructor review comparison", () => {
  beforeEach(() => vi.clearAllMocks());
  it("keeps approved teacher scores distinct from the original student results", async () => {
    vi.mocked(http.get).mockResolvedValue({ data: response(true) });
    const result = await createInstructorReviewGateway().getForm("assignment");
    expect(result.results[0].criteria[0]).toMatchObject({ score: 8, comment: "Approved teacher feedback" });
    expect(result.studentResults?.[0].criteria[0]).toMatchObject({ score: 2, comment: "Original student feedback" });
    expect(result.canSubmit).toBe(false);
  });
  it("offers instructor AI without exposing it on the student gateway", async () => {
    vi.mocked(http.get).mockResolvedValue({ data: response(false) });
    vi.mocked(http.post).mockResolvedValue({ data: { draftId: "ai", review: { answers: [] } } });
    const gateway = createInstructorReviewGateway();
    await gateway.getForm("assignment");
    await gateway.proposeAi!("assignment", "request");
    expect(http.post).toHaveBeenCalledWith("/api/v1/answer-reviews/instructor/assignments/assignment/ai-proposals", { requestId: "request" }, { baseURL: "/grading-api" });
  });
});
