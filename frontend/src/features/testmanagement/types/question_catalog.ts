import type { InterviewTargetLevel } from "../utils/interview_target_levels";
import type { RubricLevelDTO } from "../utils/rubric_levels";
import type { BaseDTO, BaseFilter } from "@/shared/types";

export type QuestionDifficulty = "EASY" | "MEDIUM" | "HARD";
export type CatalogStatus = "ACTIVE" | "ARCHIVED";
export type QuestionStatus = "ACTIVE" | "ARCHIVED";
export type QuestionBankStatus = "DRAFT" | "PUBLISHED" | "ARCHIVED" | "DELETED";
export type QuestionType = "QUIZ" | "ESSAY" | "CODING";
export type EssaySubmissionMode = "TEXT" | "FILE" | "URL";
export type CodingLanguage = "JAVA" | "CPP" | "PYTHON";
export type CodingTestCaseVisibility = "SAMPLE" | "HIDDEN";
export type QuizType = "SINGLE_CHOICE" | "MULTIPLE_CHOICE" | "TRUE_FALSE" | "SHORT_ANSWER";
export type TagCategory = "TECHNOLOGY" | "CONCEPT" | "COURSE" | "LEARNING_OUTCOME";

export interface QuestionTagGroupDTO extends BaseDTO {
  name?: string;
  category?: TagCategory;
  status?: CatalogStatus;
  updatedAt?: string;
  expectedUpdatedAt?: string;
}

export interface QuestionTagDTO extends BaseDTO {
  groupId?: string;
  groupName?: string;
  name?: string;
  status?: CatalogStatus;
  updatedAt?: string;
  expectedUpdatedAt?: string;
}

export interface QuestionBankDTO extends BaseDTO {
  name?: string;
  description?: string;
  questionType?: QuestionType;
  tagIds?: string[];
  questionCount?: number;
  status?: QuestionBankStatus;
  shared?: boolean;
  updatedAt?: string;
  expectedUpdatedAt?: string;
}

export interface QuestionOptionDTO extends BaseDTO {
  content?: string;
  isCorrect?: boolean;
  orderIndex?: number;
}

export interface EssayQuestionConfigDTO {
  allowedSubmissionModes: EssaySubmissionMode[];
  allowedFileExtensions?: string[];
  maxFileSizeBytes?: number;
}

export interface CodingLanguageConfigDTO {
  language: CodingLanguage;
  starterCode: string;
}

export interface CodingTestCaseDTO {
  visibility: CodingTestCaseVisibility;
  input: string;
  expectedOutput: string;
  points: number;
  orderIndex?: number;
}

export interface CodingQuestionConfigDTO {
  inputDescription: string;
  outputDescription: string;
  constraints: string;
  timeLimitMs: number;
  memoryLimitMb: number;
  networkAccessAllowed?: boolean;
  fileSystemAccessAllowed?: boolean;
  processLimit?: number;
  languages: CodingLanguageConfigDTO[];
  testCases: CodingTestCaseDTO[];
}

export interface RubricCriterionDTO {
  targetLevel?: InterviewTargetLevel | null;
  criterionId?: string;
  displayOrder?: number;
  name: string;
  description?: string;
  maxScore: number;
  /** Chỉ sửa ở trang quản lý rubric; form câu hỏi gửi lại nguyên vẹn. */
  levels?: RubricLevelDTO[];
}

export interface QuestionDTO extends BaseDTO {
  bankId?: string;
  bankName?: string;
  type?: QuestionType;
  quizType?: QuizType;
  difficulty?: QuestionDifficulty;
  content?: string;
  explanation?: string;
  answer?: string;
  points?: number;
  estimatedDurationSeconds?: number;
  minWords?: number;
  maxWords?: number;
  /** Tiêu đề và thẻ riêng của câu hỏi (câu cũ để trống: lấy từ rubricTitle/rubricDescription). */
  title?: string;
  tags?: string;
  rubricId?: string;
  /** Server đặt: câu hỏi dùng nguyên rubric chọn từ thư viện. */
  rubricFromLibrary?: boolean;
  rubricTitle?: string;
  rubricDescription?: string;
  rubricVersionNumber?: number;
  rubricCriteria?: RubricCriterionDTO[];
  options?: QuestionOptionDTO[];
  contentFormat?: "TEXT" | "MARKDOWN";
  essayConfig?: EssayQuestionConfigDTO;
  codingConfig?: CodingQuestionConfigDTO;
  status?: QuestionStatus;
  revisionNumber?: number;
  updatedAt?: string;
  expectedUpdatedAt?: string;
}

export interface QuestionTagGroupFilter extends BaseFilter {
  category?: TagCategory;
  status?: CatalogStatus;
}

export interface QuestionTagFilter extends BaseFilter {
  groupId?: string;
  status?: CatalogStatus;
}

export interface QuestionBankFilter extends BaseFilter {
  questionType?: QuestionType;
  questionTypes?: QuestionType[];
  libraryScope?: "MY" | "FA";
  excludeCoding?: boolean;
  status?: QuestionBankStatus;
  tagId?: string;
}

export interface QuestionFilter extends BaseFilter {
  bankId?: string;
  type?: QuestionType;
  quizType?: QuizType;
  difficulty?: QuestionDifficulty;
  status?: QuestionStatus;
  search?: string;
}

export interface QuestionImportResult {
  importedCount: number;
  questionIds: string[];
}

export interface QuestionVersionCommand {
  expectedUpdatedAt?: string;
}

export interface QuestionOptionsCommand extends QuestionVersionCommand {
  options: QuestionOptionDTO[];
}

export interface QuestionAnswersCommand extends QuestionVersionCommand {
  correctOptionIds: string[];
}
