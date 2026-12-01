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
  lockVersion?: number;
  expectedLockVersion?: number;
}

export interface QuestionTagDTO extends BaseDTO {
  groupId?: string;
  groupName?: string;
  name?: string;
  status?: CatalogStatus;
  lockVersion?: number;
  expectedLockVersion?: number;
}

export interface QuestionBankDTO extends BaseDTO {
  name?: string;
  description?: string;
  questionType?: QuestionType;
  tagIds?: string[];
  questionCount?: number;
  status?: QuestionBankStatus;
  shared?: boolean;
  lockVersion?: number;
  expectedLockVersion?: number;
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

export interface QuestionDTO extends BaseDTO {
  bankId?: string;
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
  rubricId?: string;
  options?: QuestionOptionDTO[];
  contentFormat?: "TEXT" | "MARKDOWN";
  essayConfig?: EssayQuestionConfigDTO;
  codingConfig?: CodingQuestionConfigDTO;
  status?: QuestionStatus;
  revisionNumber?: number;
  lockVersion?: number;
  expectedLockVersion?: number;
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
  expectedLockVersion?: number;
}

export interface QuestionOptionsCommand extends QuestionVersionCommand {
  options: QuestionOptionDTO[];
}

export interface QuestionAnswersCommand extends QuestionVersionCommand {
  correctOptionIds: string[];
}
