/** View models for the UI preview, not a replacement for grading-service DTOs. */
export interface ReviewCriterionPreview {
  id: string;
  name: string;
  description: string;
  maxScore: number;
}
export interface ReviewRubricPreview {
  id: string;
  name: string;
  versions: { number: number; criteria: ReviewCriterionPreview[] }[];
}
export interface ReviewLearnerPreview {
  id: string;
  name: string;
  email: string;
  hasSubmission: boolean;
}
export interface ReviewAssessmentPreview {
  /** Binding supplied by Assessment, or explicitly labelled development demo configuration; never chosen by this form. */
  rubricId: string | null;
  rubricVersionNumber: number | null;
  rubricBindingMessage?: string;
  rubricBindingDemo?: boolean;
  id: string;
  title: string;
  learners: ReviewLearnerPreview[];
}
export interface ReviewAllocationInput {
  anonymous?: boolean;
  type?: "SELF" | "PEER";
  assessmentId: string;
  rubricId: string;
  versionNumber: number;
  dueAt: string | null;
}
export interface ReviewAllocationPreview {
  anonymous?: boolean;
  type: "SELF" | "PEER";
  configurationVersion: number;
  assignmentId: string;
  assessmentId: string;
  managementVersion: number;
  reviewedAnswers: number;
  reviewer: ReviewLearnerPreview;
  author: ReviewLearnerPreview;
  answerCount: number;
  rubricId: string;
  rubricName: string;
  versionNumber: number;
  dueAt: string | null;
  status: "ASSIGNED" | "PARTIALLY_SUBMITTED" | "SUBMITTED" | "CANCELLED" | "OVERDUE";
}
export interface ReviewAllocationResult {
  excludedLearnersKnown?: boolean;
  type: "SELF" | "PEER";
  assessmentId: string;
  createdCount: number;
  reusedCount: number;
  assignments: ReviewAllocationPreview[];
  excludedLearners: ReviewLearnerPreview[];
}
export interface ReviewAssignmentOptions {
  assessments: ReviewAssessmentPreview[];
  rubrics: ReviewRubricPreview[];
  assignments: Record<string, ReviewAllocationPreview[]>;
}
export interface ReviewAssignmentDeadlineInput {
  assessmentId: string;
  type: "SELF" | "PEER";
  expectedVersion: number;
  dueAt: string | null;
}
export interface ReviewAssignmentPreviewGateway {
  load: () => Promise<ReviewAssignmentOptions>;
  allocate: (input: ReviewAllocationInput) => Promise<ReviewAllocationResult>;
  updateDeadline: (input: ReviewAssignmentDeadlineInput) => Promise<ReviewAllocationPreview[]>;
  cancel: (assessmentId: string, type: "SELF" | "PEER", expectedVersion: number) => Promise<ReviewAllocationPreview[]>;
}
