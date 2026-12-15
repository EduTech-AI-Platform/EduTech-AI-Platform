import type { QuestionDTO, QuestionDifficulty, QuestionType } from "./question_catalog";

export type AssessmentStatus = "DRAFT" | "PUBLISHED" | "CLOSED" | "ARCHIVED" | string;
export type AssessmentContentType = "QUIZ" | "ESSAY" | "FILE_UPLOAD" | "URL" | "CODING";
export type AssessmentTypeSummary = AssessmentContentType | "MIXED";
export type AssessmentQuestionType = AssessmentContentType | string;
export type AssessmentQuizType = "SINGLE_CHOICE" | "MULTIPLE_CHOICE" | "TRUE_FALSE" | string;
export type AssessmentDifficulty = "EASY" | "MEDIUM" | "HARD" | string;

export interface MonitoringAssessmentSummary {
  id: string;
  title: string;
  description?: string | null;
  categoryId?: string | null;
  categoryName?: string | null;
  departmentId?: number | null;
  type?: AssessmentTypeSummary | null;
  contentTypes?: AssessmentContentType[] | null;
  status: AssessmentStatus;
  durationMinutes: number;
  questionCount?: number | null;
  openAt?: string | null;
  closeAt?: string | null;
  createdAt?: string | null;
  updatedAt?: string | null;
  createdBy?: number | null;
  updatedBy?: number | null;
  inProgressAttemptCount?: number;
}

export interface MonitoringSetupAssessmentSummary extends MonitoringAssessmentSummary {
  monitoringConfigId: string | null;
  antiCheatEnabled: boolean;
}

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

export interface AssessmentBankScoring {
  easyPoints?: number | null;
  mediumPoints?: number | null;
  hardPoints?: number | null;
  weightPercent?: number | null;
}

export interface AssessmentBankDTO extends AssessmentBankScoring {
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
  easyMinPoints?: number | null;
  easyMaxPoints?: number | null;
  mediumMinPoints?: number | null;
  mediumMaxPoints?: number | null;
  hardMinPoints?: number | null;
  hardMaxPoints?: number | null;
}

export type AssessmentQuestionSelectionMode = "LEGACY_FIXED" | "POLICY_CONFIGURED";

export interface AssessmentDTO {
  id: string;
  candidateCount?: number | null;
  submittedCount?: number | null;
  questionsByType?: Partial<Record<QuestionType, number>> | null;
  topicId?: number | null;
  courseAssessmentTypeId?: number | null;
  title: string;
  description?: string | null;
  categoryId?: string | null;
  categoryName?: string | null;
  departmentId?: number | null;
  type: AssessmentTypeSummary;
  contentTypes?: AssessmentContentType[];
  status: AssessmentStatus;
  questionSelectionMode?: AssessmentQuestionSelectionMode;
  durationMinutes: number;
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
  replacementBankId?: string | null;
  isCustom?: boolean;
}

export interface AssessmentCustomQuestionRequest extends Omit<QuestionDTO, "bankId" | "id" | "updatedAt" | "expectedUpdatedAt"> {
  replacementBankId: string;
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
  confirmRequiredSelection?: boolean;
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
  topicId?: number | null;
  courseAssessmentTypeId?: number | null;
  title: string;
  description: string;
  categoryId: string;
  type: AssessmentTypeSummary;
  contentTypes: AssessmentContentType[];
  durationMinutes: number;
  questionCount?: number | null;
  easyCount?: number | null;
  mediumCount?: number | null;
  hardCount?: number | null;
  isActive: boolean;
  banks?: Array<AssessmentBankScoring & { bankId: string; questionCount: number; easyCount: number; mediumCount: number; hardCount: number }>;
}

export interface AssessmentCreateRequest extends AssessmentUpdateRequest {
  departmentId: number;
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
