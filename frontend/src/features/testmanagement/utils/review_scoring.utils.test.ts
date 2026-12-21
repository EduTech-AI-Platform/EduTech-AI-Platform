import { expect, it } from "vitest";
import { rubricWeightedAverage } from "./review_scoring.utils";
import type { AssignedReviewPreview } from "../types/assigned_review";

it("uses question points and bank multipliers once, while keeping legacy scoring", () => {
  const assignment: AssignedReviewPreview = { id: "a", code: "", assessmentTitle: "Essay", authorDisplayName: "Peer", anonymous: true,
    dueAt: null, status: "SUBMITTED", reviewedAnswers: 2, rubricVersion: 1,
    answers: [2, 4].map((points, index) => ({ id: String(index), type: "ESSAY", language: null, questionContent: "Question", answerContent: "Answer",
      scoringWeight: { points, multiplier: 40 / 6 }, rubric: { versionNumber: 1, criteria: [{ id: "c", name: "Correctness", description: "", maxScore: 10 }] } })) };
  const results = [8, 6].map((score, index) => ({ answerId: String(index), requestId: "r", totalScore: score,
    criteria: [{ criterionId: "c", score, comment: "Reasoned feedback" }] }));
  expect(rubricWeightedAverage(assignment, {}, results)).toBe(6.67);
  assignment.answers.forEach(answer => { answer.scoringWeight = undefined; });
  expect(rubricWeightedAverage(assignment, {}, results)).toBe(7);
  assignment.answers[0].scoringWeight = { points: 2, multiplier: 20 };
  expect(rubricWeightedAverage(assignment, {}, results)).toBeUndefined();
});
