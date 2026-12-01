import type { QuestionDTO, QuestionDifficulty, QuestionType } from "./question_catalog";

export type AssessmentStatus = "DRAFT" | "PUBLISHED" | "CLOSED" | "ARCHIVED" | string;
export type AssessmentContentType = "QUIZ" | "ESSAY" | "FILE_UPLOAD" | "URL" | "CODING";
export type AssessmentTypeSummary = AssessmentContentType | "MIXED";
export type AssessmentQuestionType = AssessmentContentType | string;
export type AssessmentQuizType = "SINGLE_CHOICE" | "MULTIPLE_CHOICE" | "TRUE_FALSE" | string;
export type AssessmentDifficulty = "EASY" | "MEDIUM" | "HARD" | string;

export interface AssessmentOptionDTO {
  id: string;
  content: string;
  orderIndex: number;
}

export interface AssessmentQuestionDTO {
  id: string;
  revisionNumber: number;
  type: AssessmentQuestionType;
  difficulty: AssessmentDifficulty;
  content: string;
  quizType?: AssessmentQuizType | null;
  points: number;
  estimatedDurationSeconds?: number | null;
  minWords?: number | null;
  maxWords?: number | null;
  rubricId?: string | null;
  options?: AssessmentOptionDTO[] | null;
}

export interface AssessmentBankDTO {
  bankId: string;
  bankName: string;
  questionCount: number;
  easyCount: number;
  mediumCount: number;
  hardCount: number;
  questions: AssessmentQuestionDTO[];
}

export interface AssessmentBankQuestionStats {
  bankId: string;
  bankName: string;
  questionType: QuestionType;
  availableQuestionCount: number;
  availableEasyCount: number;
  availableMediumCount: number;
  availableHardCount: number;
}

export interface AssessmentDTO {
  id: string;
  title: string;
  description?: string | null;
  categoryId?: string | null;
  categoryName?: string | null;
  tenantId?: number | null;
  type: AssessmentTypeSummary;
  contentTypes?: AssessmentContentType[];
  status: AssessmentStatus;
  durationMinutes: number;
  maxAttempts: number;
  questionCount: number;
  easyCount?: number | null;
  mediumCount?: number | null;
  hardCount?: number | null;
  banks: AssessmentBankDTO[];
  isActive: boolean;
  seriesId?: string | null;
  versionNumber?: number | null;
  createdAt?: string | null;
  updatedAt?: string | null;
  createdBy?: string | null;
  updatedBy?: string | null;
}

export interface AssessmentPageResponse {
  content: AssessmentDTO[];
  number: number;
  size: number;
  totalElements: number;
  totalPages: number;
  first: boolean;
  last: boolean;
}

export interface AssessmentAvailabilityRequest {
  contentTypes: AssessmentContentType[];
  questionCount: number;
  easyCount: number;
  mediumCount: number;
  hardCount: number;
  banks: Array<{ bankId: string; questionCount: number; easyCount: number; mediumCount: number; hardCount: number }>;
}

export interface AssessmentAvailabilityResponse {
  available: boolean;
  warnings: string[];
}

export interface AssessmentQuestionCandidate {
  questionId: string;
  revisionId: string;
  orderIndex: number | null;
  question: QuestionDTO;
}

export interface AssessmentQuestionCandidatePage {
  content: AssessmentQuestionCandidate[];
  number: number;
  totalPages: number;
  totalElements: number;
}

export interface AssessmentQuestionSelectionRequest {
  questions: Array<{ questionId: string; revisionId: string }>;
  complete: boolean;
}

export interface AssessmentQuestionCandidateFilter {
  bankId: string;
  type?: QuestionType;
  difficulty?: QuestionDifficulty;
  search?: string;
  page: number;
  size: number;
}

export interface AssessmentUpdateRequest {
  title: string;
  description: string;
  categoryId: string;
  type: AssessmentTypeSummary;
  contentTypes: AssessmentContentType[];
  durationMinutes: number;
  maxAttempts: number;
  questionCount?: number | null;
  easyCount?: number | null;
  mediumCount?: number | null;
  hardCount?: number | null;
  isActive: boolean;
  banks?: Array<{ bankId: string; questionCount: number; easyCount: number; mediumCount: number; hardCount: number }>;
}

export interface AssessmentCreateRequest extends AssessmentUpdateRequest {
  tenantId: number;
}
export interface AttemptOptionDTO {
  id: string;
  content: string;
}

export interface AttemptQuestionDTO {
  id: string;
  orderIndex: number;
  type: string;
  quizType?: string | null;
  content: string;
  points: number;
  options?: AttemptOptionDTO[] | null;
}

export interface AttemptSavedAnswerDTO {
  questionId: string;
  selectedOptionIds: string[];
  text?: string | null;
}

export interface AttemptDTO {
  id: string;
  assessmentId: string;
  assessmentTitle: string;
  attemptNumber: number;
  status: "IN_PROGRESS" | "SUBMITTED" | string;
  startedAt: string;
  deadlineAt: string;
  submittedAt?: string | null;
  remainingSeconds: number;
  questions: AttemptQuestionDTO[];
  answers: AttemptSavedAnswerDTO[];
}

export interface AttemptSaveResult {
  savedAt: string;
  remainingSeconds: number;
  answeredCount: number;
}

export interface AttemptAnswerInput {
  questionId: string;
  selectedOptionIds: string[];
  text: string | null;
}
