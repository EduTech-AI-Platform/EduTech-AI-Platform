import type { GuestGroupPhase } from "@/features/testmanagement/types/guest";

export interface MyAssessmentDTO {
  memberId: string;
  assessmentId: string;
  assessmentTitle: string;
  durationMinutes?: number | null;
  className?: string | null;
  startsAt?: string | null;
  endsAt?: string | null;
  phase: GuestGroupPhase;
  attemptsUsed: number;
  maxAttempts: number | null;
  attemptInProgress: boolean;
}
