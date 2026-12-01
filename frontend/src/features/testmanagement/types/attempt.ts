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
  minWords?: number | null;
  maxWords?: number | null;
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
