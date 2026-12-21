import { beforeEach, describe, expect, it, vi } from "vitest";
import { AxiosError } from "axios";
import http from "@/shared/api/axios";
import { buildScoreBatch } from "../utils/review_scoring.utils";
import { createLearnerReviewHttpGateway } from "./learner_review_http.api";
vi.mock("@/shared/api/axios", () => ({ default: { get: vi.fn(), post: vi.fn() } }));
vi.mock("@/shared/auth/store/store", () => ({ store: { getState: () => ({ auth: { firstName: "Bob", lastName: "Trần" } }) } }));
function form(overrides = {}) {
  return { assignmentId: "assignment", assessmentTitle: "Java", anonymous: true, type: "PEER", dueAt: "2030-01-01T00:00:00Z", versionNumber: 2,
    progress: { status: "ASSIGNED", totalAnswers: 1, reviewedAnswers: 0 }, reviewRequestIds: {},
    answers: [{ answerId: "public-answer", questionOrder: 1, answerType: "ESSAY", questionContent: "OOP?", answerContent: "Đóng gói", language: null, reviewable: true,
      rubric: { canSubmit: true, criteria: [{ criterionId: "snapshot-criterion", name: "Logic", description: "", displayOrder: 1, maxScore: 10 }] } },
      { answerId: "quiz", questionOrder: 2, answerType: "MULTIPLE_CHOICE", questionContent: "1+1?", answerContent: "2", language: null, reviewable: false, rubric: null }], ...overrides };
}
const saved = [{ answerId: "public-answer", submittedAt: "2026-10-27T00:00:00Z", totalScore: 0,
  criteria: [{ criterionId: "snapshot-criterion", score: 0, comment: null }] }];
beforeEach(() => { vi.resetAllMocks(); });
describe("Learner review HTTP gateway", () => {
  it("does not expose AI generation to student reviewers", () => {
    expect(createLearnerReviewHttpGateway().proposeAi).toBeUndefined();
  });
  it("loads every learner page and uses scoped forms without any manager endpoint", async () => {
    vi.mocked(http.get).mockImplementation(async (url, options) => {
      if (url.endsWith("/assignments")) return { data: { totalPages: 2, content: [{ assignmentId: (options?.params as { page?: number } | undefined)?.page === 0 ? "one" : "two" }] } };
      return { data: form({ assignmentId: url.includes("/one/") ? "one" : "two" }) };
    });
    const data = await createLearnerReviewHttpGateway().load();
    expect(data.assignments).toHaveLength(2);
    expect(data.learnerName).toBe("Bob Trần");
    expect(data.assignments[0].authorDisplayName).toContain("Anonymous");
    expect(data.assignments[0].answers).toHaveLength(1);
    expect(data.assignments[0].readonlyAnswers).toHaveLength(1);
    expect(http.get).not.toHaveBeenCalledWith(expect.stringContaining("management"), expect.anything());
  });
  it("loads at most three scoped forms concurrently and preserves list order", async () => {
    const ids = ["one", "two", "three", "four"];
    const releases = new Map<string, () => void>();
    vi.mocked(http.get).mockImplementation(async url => {
      if (url.endsWith("/assignments")) return { data: { totalPages: 1, content: ids.map(assignmentId => ({ assignmentId })) } };
      const id = ids.find(value => url.includes(`/${value}/`))!;
      await new Promise<void>(resolve => releases.set(id, resolve));
      return { data: form({ assignmentId: id }) };
    });
    const pending = createLearnerReviewHttpGateway().load();
    await vi.waitFor(() => expect([...releases.keys()]).toEqual(ids.slice(0, 3)));
    releases.get("three")!();
    releases.get("two")!();
    releases.get("one")!();
    await vi.waitFor(() => expect(releases.has("four")).toBe(true));
    releases.get("four")!();
    expect((await pending).assignments.map(item => item.id)).toEqual(ids);
  });
  it("maps zero scores, public aliases and persisted request IDs without guessing a version", async () => {
    vi.mocked(http.get).mockResolvedValueOnce({ data: form({ versionNumber: null, progress: { status: "PARTIALLY_SUBMITTED", totalAnswers: 1, reviewedAnswers: 1 }, reviewRequestIds: { "public-answer": "original-request" } }) }).mockResolvedValueOnce({ data: saved });
    const data = await createLearnerReviewHttpGateway().getForm("assignment");
    expect(data.results[0]).toMatchObject({ answerId: "public-answer", requestId: "original-request", totalScore: 0 });
    expect(data.assignment.rubricVersion).toBeNull();
    expect(data.canSubmit).toBe(true);
  });
  it("keeps cancelled assignments and prevents submitting even if upstream rubric allows it", async () => {
    vi.mocked(http.get).mockResolvedValueOnce({ data: form({ progress: { status: "CANCELLED", totalAnswers: 1, reviewedAnswers: 0 } }) }).mockResolvedValueOnce({ data: [] });
    expect((await createLearnerReviewHttpGateway().getForm("assignment")).canSubmit).toBe(false);
  });
  it("submits an exact SELF batch and reloads the form/results instead of inventing success data", async () => {
    vi.mocked(http.post).mockResolvedValue({ data: saved });
    vi.mocked(http.get).mockResolvedValueOnce({ data: form({ type: "SELF", progress: { status: "SUBMITTED", totalAnswers: 1, reviewedAnswers: 1 }, reviewRequestIds: { "public-answer": "req" } }) }).mockResolvedValueOnce({ data: saved });
    const batch = { answers: [{ answerId: "public-answer", requestId: "req", type: "SELF" as const, criteria: [{ criterionId: "snapshot-criterion", score: 0, comment: null }] }] };
    const result = await createLearnerReviewHttpGateway().submit("assignment", batch);
    expect(http.post).toHaveBeenCalledExactlyOnceWith("/api/v1/answer-reviews/assignments/assignment/reviews/batch", batch, { baseURL: "/grading-api" });
    expect(result.assignment.status).toBe("SUBMITTED");
    expect(result.canSubmit).toBe(false);
  });
  it("surfaces permission errors and does not retry or replace data with a fixture", async () => {
    const error = new AxiosError("Forbidden");
    error.response = { status: 403, data: { message: "Missing review permission" } } as typeof error.response;
    vi.mocked(http.get).mockRejectedValue(error);
    await expect(createLearnerReviewHttpGateway().load()).rejects.toThrow("Missing review permission");
    expect(http.get).toHaveBeenCalledTimes(1);
  });
  it("reports that a successful write could not be refreshed", async () => {
    vi.mocked(http.post).mockResolvedValue({ data: saved });
    vi.mocked(http.get).mockRejectedValue(new Error("offline"));
    await expect(createLearnerReviewHttpGateway().submit("assignment", { answers: [] })).rejects.toThrow("The review was submitted");
    expect(http.post).toHaveBeenCalledTimes(1);
  });
  it("fails closed for saved partial data missing its original idempotency IDs", async () => {
    vi.mocked(http.get).mockResolvedValueOnce({ data: form() }).mockResolvedValueOnce({ data: saved });
    expect((await createLearnerReviewHttpGateway().getForm("assignment")).canSubmit).toBe(false);
  });
  it("builds a SELF batch with saved request IDs and the rubric snapshot criterion IDs", async () => {
    vi.mocked(http.get).mockResolvedValueOnce({ data: form({ type: "SELF", reviewRequestIds: { "public-answer": "persisted-id" } }) }).mockResolvedValueOnce({ data: saved.map(result => ({ ...result, criteria: result.criteria.map(criterion => ({ ...criterion, comment: "Reasoned review feedback" })) })) });
    const data = await createLearnerReviewHttpGateway().getForm("assignment");
    const batch = buildScoreBatch(data.assignment, {}, data.results);
    expect(batch.answers[0]).toMatchObject({ type: "SELF", answerId: "public-answer", requestId: "persisted-id", criteria: [{ criterionId: "snapshot-criterion", score: 0, comment: "Reasoned review feedback" }] });
  });

});
