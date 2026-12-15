import type { ReviewCriterionPreview } from "./peer_review";

/** Preview models only. Real API responses must enforce reviewer and tenant scopes. */
export interface AssignedReviewAnswerPreview {
  id: string;
  type: "ESSAY" | "CODING";
  questionContent: string;
  answerContent: string;
  language: string | null;
  scoringWeight?: { points: number; multiplier: number } | null;
  rubric: { versionNumber: number | null; criteria: ReviewCriterionPreview[] };
}
export interface AssignedReviewPreview {
  type?: "SELF" | "PEER" | "INSTRUCTOR";
  id: string;
  code: string;
  assessmentTitle: string;
  authorDisplayName: string;
  anonymous: boolean;
  dueAt: string | null;
  status: "ASSIGNED" | "PARTIALLY_SUBMITTED" | "SUBMITTED" | "CANCELLED";
  reviewedAnswers: number;
  rubricVersion: number | null;
  readonlyAnswers?: { id: string; questionContent: string; answerContent: string }[];
  answers: AssignedReviewAnswerPreview[];
}
export interface AssignedReviewsPreviewData {
  learnerName: string;
  courseName: string;
  assignments: AssignedReviewPreview[];
}
export interface AssignedReviewsPreviewGateway {
  load: () => Promise<AssignedReviewsPreviewData>;
}
