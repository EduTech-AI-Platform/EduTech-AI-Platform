import type {
  AttemptSubmitReason,
  ScoreStatus,
} from "@/features/testmanagement/types/candidateGroup";

export type ItemGradeStatus =
  | "AUTO_GRADED"
  | "PENDING_MANUAL"
  | "MANUAL_GRADED";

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
}

export interface ManualGradeRequest {
  score: number;
  comment: string;
  reason: string;
  expectedVersion: number;
}
