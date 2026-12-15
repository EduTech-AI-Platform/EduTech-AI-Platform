import type {
  AttemptSubmitReason,
  ScoreStatus,
} from "@/features/testmanagement/types/candidateGroup";

export type ItemGradeStatus =
  | "AUTO_GRADED"
  | "PENDING_MANUAL"
  | "MANUAL_GRADED";

export type CodeReviewState = "NOT_RUN" | "COMPLETED" | "COMPILE_ERROR";

export type CodeTestStatus =
  | "PASSED"
  | "WRONG_ANSWER"
  | "TIME_LIMIT_EXCEEDED"
  | "MEMORY_LIMIT_EXCEEDED"
  | "OUTPUT_LIMIT_EXCEEDED"
  | "RUNTIME_ERROR"
  | "UNKNOWN";

export type CodeTestKind = "SAMPLE" | "HIDDEN";

export interface CodeReviewTestDTO {
  testCaseId: string;
  kind?: CodeTestKind | null;
  position: number;
  verdict: CodeTestStatus;
  worth: number;
  earned: number;
  elapsedMillis: number;
  input?: string | null;
  expectedOutput?: string | null;
  actualOutput?: string | null;
  errorMessage?: string | null;
}

export interface CodeReviewDTO {
  language?: string | null;
  state: CodeReviewState;
  compilerMessage?: string | null;
  tests: CodeReviewTestDTO[];
}

export interface AttemptGradingChoiceDTO {
  text: string;
  selected: boolean;
  correct: boolean;
}

export interface AttemptGradingItemDTO {
  assessmentQuestionId: string;
  orderIndex: number;
  type: string;
  quizType?: string | null;
  prompt: string;
  points: number;
  status?: ItemGradeStatus | null;
  awarded?: number | null;
  answerText?: string | null;
  expectedAnswer?: string | null;
  minWords?: number | null;
  maxWords?: number | null;
  choices: AttemptGradingChoiceDTO[];
  manualVersion: number;
  manualComment?: string | null;
  gradedByName?: string | null;
  manualGradedAt?: string | null;
  code?: CodeReviewDTO | null;
}

export interface ReleaseAllDTO {
  released: number;
  waitingForManualGrading: number;
  notGradedYet: number;
}

export interface BankScoreDTO {
  bankId: string;
  bankName?: string | null;
  earned: number;
  max: number;
  ungradedCount: number;
}

export interface AttemptGradingDTO {
  attemptId: string;
  attemptNumber: number;
  submittedAt: string;
  submitReason?: AttemptSubmitReason | null;
  candidateName: string;
  candidateEmail?: string | null;
  scoreStatus?: ScoreStatus | null;
  autoScore?: number | null;
  manualScore?: number | null;
  maxScore?: number | null;
  pendingManualCount: number;
  items: AttemptGradingItemDTO[];
  banks: BankScoreDTO[];
}

export interface ManualGradeRequest {
  score: number;
  comment: string;
  reason: string;
  expectedVersion: number;
}
