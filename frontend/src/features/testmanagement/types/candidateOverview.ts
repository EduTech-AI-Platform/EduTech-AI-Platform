export type OverviewAssessmentStatus =
  | "DRAFT"
  | "PUBLISHED"
  | "CLOSED"
  | "ARCHIVED";

export interface CandidateAssessmentOverviewDTO {
  assessmentId: string;
  title: string;
  type: string;
  versionNumber?: number | null;
  status: OverviewAssessmentStatus;
  durationMinutes?: number | null;
  questionCount: number;
  questionsByType: Record<string, number>;
  links: number;
  activeLinks: number;
  joined: number;
  inProgress: number;
  submitted: number;
  lastActivityAt?: string | null;
}

export interface CandidateAssessmentOverviewPageDTO {
  content: CandidateAssessmentOverviewDTO[];
  number: number;
  size: number;
  totalElements: number;
  totalPages: number;
}
