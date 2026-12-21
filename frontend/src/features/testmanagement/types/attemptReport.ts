import type { ScoreStatus } from "./candidateGroup";
import type { WindowProctoringStats } from "./attempt";

export interface ReportSummary {
  questionCount: number;
  answeredCount: number;
  score: number | null;
  maxScore: number | null;
  correctCount: number | null;
  partialCount: number | null;
  wrongCount: number | null;
  pendingCount: number | null;
}

export interface AttemptReportDTO {
  attemptId: string;
  assessmentId: string;
  assessmentTitle: string;
  candidateName: string;
  attemptNumber: number;
  startedAt: string | null;
  submittedAt: string | null;
  elapsedSeconds: number;
  scoreVisible: boolean;
  answersVisible: boolean;
  scoreReleaseAt: string | null;
  answersReleaseAt: string | null;
  scoreStatus: ScoreStatus | null;
  score: number | null;
  maxScore: number | null;
  questionCount: number;
  answeredCount: number;
  windowProctoring: WindowProctoringStats;
  sections: { bankId: string; bankName: string; summary: ReportSummary }[];
  difficulties: { difficulty: string; summary: ReportSummary }[];
  questions: {
    id: string;
    orderIndex: number;
    sectionName: string;
    difficulty: string;
    quizType: string | null;
    type?: string;
    language?: string | null;
    content: string;
    answerText: string | null;
    expectedAnswer: string | null;
    explanation: string | null;
    options: { content: string; selected: boolean; correct: boolean }[];
    points: number | null;
    awarded: number | null;
  }[];
}
