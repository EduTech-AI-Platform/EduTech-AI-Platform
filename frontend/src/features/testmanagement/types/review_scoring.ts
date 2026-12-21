import type { AssignedReviewPreview, AssignedReviewsPreviewGateway } from "./assigned_review";

export interface ReviewCriterionDraft { score: string; comment: string }
export type ReviewDraft = Record<string, Record<string, ReviewCriterionDraft>>;
export interface ReviewScoreBatch {
  aiDraftId?: string;
  approvalReason?: string;
  sendEmail?: boolean;
  testRecipientEmail?: string;
  answers: {
    requestId: string;
    answerId: string;
    type: "SELF" | "PEER" | "INSTRUCTOR";
    criteria: { criterionId: string; score: number; comment: string | null }[];
  }[];
}
export interface ReviewAnswerResult {
  answerId: string;
  requestId: string;
  totalScore: number;
  criteria: { criterionId: string; score: number; comment: string | null }[];
}
export interface ReviewScoreSummary { reviewScore: number | null; assessmentContribution: number | null; assessmentMaximum: number | null }
export interface ReviewScoringForm {
  approvedScore?: ReviewScoreSummary;
  assignment: AssignedReviewPreview;
  results: ReviewAnswerResult[];
  studentResults?: ReviewAnswerResult[];
  submittedAt: string | null;
  canSubmit: boolean;
  editableResults?: boolean;
  approval?: { status: string; reason: string | null; effectiveResults: ReviewAnswerResult[] };
  moderation?: boolean;
}
export interface ReviewScoringPreviewGateway extends AssignedReviewsPreviewGateway {
  proposeAi?: (assignmentId: string, requestId: string, excludedCriteria?: Record<string, string[]>, excludedAnswerIds?: string[]) => Promise<{ draftId?: string; review: ReviewScoreBatch }>;
  getForm: (assignmentId: string) => Promise<ReviewScoringForm>;
  submit: (assignmentId: string, batch: ReviewScoreBatch) => Promise<ReviewScoringForm>;
}
