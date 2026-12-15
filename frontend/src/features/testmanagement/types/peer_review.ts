import type { RubricLevel } from "../utils/rubric_levels";
/** View models for the UI preview, not a replacement for grading-service DTOs. */
export interface ReviewCriterionPreview {
  id: string;
  name: string;
  description: string;
  maxScore: number;
  /** Mức đánh giá hướng dẫn chấm; rubric cũ không có mức. */
  levels?: RubricLevel[];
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
export interface ReviewQuestionRubricPreview {
  questionId: string;
  questionOrder: number;
  questionContent: string;
  rubric?: ReviewRubricPreview;
  versionNumber?: number;
  error?: string;
}
export interface ReviewAssessmentPreview {
  questionRubrics?: ReviewQuestionRubricPreview[];
  /** Binding supplied by Assessment, or explicitly labelled development demo configuration; never chosen by this form. */
  rubricId: string | null;
  rubricVersionNumber: number | null;
  rubricBindingMessage?: string;
  rubricBindingDemo?: boolean;
  id: string;
  title: string;
  learners: ReviewLearnerPreview[];
}
export type ReviewRequestType = "SELF" | "PEER" | "INSTRUCTOR";
export interface ReviewAllocationInput {
  opensAt?: string | null;
  candidateGroupId?: string;
  anonymous?: boolean;
  type?: ReviewRequestType;
  assessmentId: string;
  rubricId: string;
  versionNumber: number;
  dueAt: string | null;
}
export interface ReviewAllocationPreview {
  opensAt?: string | null;
  candidateGroupId?: string | null;
  sessionName?: string | null;
  roundNumber?: number;
  anonymous?: boolean;
  type: ReviewRequestType;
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
  type: ReviewRequestType;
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
  opensAt?: string | null;
  candidateGroupId?: string | null;
  assessmentId: string;
  type: ReviewRequestType;
  expectedVersion: number;
  dueAt: string | null;
}
export interface ReviewConfigurationSource {
  loadCatalog: () => Promise<ReviewAssignmentOptions>;
  loadAssessment: (assessmentId: string) => Promise<ReviewAssignmentOptions>;
}
export interface ReviewAssignmentPreviewGateway {
  configuration?: ReviewConfigurationSource;
  load: () => Promise<ReviewAssignmentOptions>;
  allocate: (input: ReviewAllocationInput) => Promise<ReviewAllocationResult>;
  updateDeadline: (input: ReviewAssignmentDeadlineInput) => Promise<ReviewAllocationPreview[]>;
  cancel: (assessmentId: string, type: ReviewRequestType, expectedVersion: number, candidateGroupId?: string | null) => Promise<ReviewAllocationPreview[]>;
}
