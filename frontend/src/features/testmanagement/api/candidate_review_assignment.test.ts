import { beforeEach, describe, expect, it, vi } from "vitest";
import http from "@/shared/api/axios";
import { findCandidateReviewAssignment, resolveInstructorGradingAssignment, type CandidateReviewAssignment } from "./peer_review_http.api";

vi.mock("@/shared/api/axios", () => ({ default: { get: vi.fn(), post: vi.fn() } }));
const row = (overrides: Partial<CandidateReviewAssignment> = {}): CandidateReviewAssignment => ({
  assignmentId: "review", assessmentId: "assessment", candidateGroupId: "session", submissionId: "attempt",
  type: "PEER", roundNumber: 1, progress: { status: "ASSIGNED", totalAnswers: 3, reviewedAnswers: 0 }, ...overrides,
});
beforeEach(() => vi.clearAllMocks());
describe("Candidate review allocation gate", () => {
  it("requires an existing allocation for the exact session and attempt", () => {
    expect(findCandidateReviewAssignment([], "session", "attempt")).toBeUndefined();
    expect(findCandidateReviewAssignment([row({ candidateGroupId: "other" }), row({ submissionId: "other" }), row({ candidateGroupId: null })], "session", "attempt")).toBeUndefined();
  });
  it.each(["SELF", "PEER", "INSTRUCTOR"] as const)("opens the configured %s allocation without creating an instructor request", async type => {
    vi.mocked(http.get).mockResolvedValue({ data: { content: [row({ type })], totalPages: 1 } });
    await expect(resolveInstructorGradingAssignment("assessment", "attempt", "session")).resolves.toBe("review");
    expect(http.post).not.toHaveBeenCalled();
  });
  it("uses the latest round and excludes cancelled assignments", () => {
    expect(findCandidateReviewAssignment([row(), row({ assignmentId: "latest", roundNumber: 2, type: "SELF" }),
      row({ assignmentId: "cancelled", roundNumber: 3, progress: { status: "CANCELLED", totalAnswers: 3, reviewedAnswers: 0 } })], "session", "attempt")?.assignmentId).toBe("latest");
  });
  it("rejects direct navigation before creation without writing data", async () => {
    vi.mocked(http.get).mockResolvedValue({ data: { content: [], totalPages: 1 } });
    await expect(resolveInstructorGradingAssignment("assessment", "attempt", "session")).rejects.toThrow("Create a review for this session");
    expect(http.post).not.toHaveBeenCalled();
  });
});
