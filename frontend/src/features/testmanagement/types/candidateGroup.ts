export type GroupPhase = "UPCOMING" | "ONGOING" | "ENDED";

export type InvitationStatus = "NOT_INVITED" | "INVITED" | "REVOKED";

export type MemberAttemptStatus = "IN_PROGRESS" | "SUBMITTED";

export type AttemptSubmitReason = "USER" | "TIMEOUT" | "SESSION_CLOSED";

export type ScoreBand = "FAIL" | "BORDERLINE" | "PASS" | "HIGH";

export type ScoreStatus =
  | "NOT_GRADED"
  | "PENDING_MANUAL"
  | "DRAFT"
  | "REVIEWED"
  | "RELEASED"
  | "UNAVAILABLE";

export type InvitationEmailStatus =
  | "NOT_SENT"
  | "PENDING"
  | "QUEUED"
  | "FAILED";

export interface CandidateGroupDTO {
  id: string;
  name: string;
  assessmentId: string;
  assessmentTitle: string;
  startsAt: string;
  endsAt: string;
  phase: GroupPhase;
  ownerUserId?: number | null;
  candidateCount: number;
  maxAttempts?: number | null;
}

export interface CreateCandidateGroupRequest {
  name: string;
  assessmentId: string;
  startsAt: string;
  endsAt: string;
}

export interface GroupSchedule {
  assessmentId: string;
  startsAt: string;
  endsAt: string;
}

export interface NewGroupForm extends GroupSchedule {
  name: string;
}

export interface CandidateMemberDTO {
  id: string;
  email: string;
  fullName: string;
  invitationStatus: InvitationStatus;
  invitedAt?: string | null;
  invitationExpiresAt?: string | null;
  emailStatus?: InvitationEmailStatus;
  emailedAt?: string | null;
  emailError?: string | null;
  attemptsUsed: number;
  attemptStatus?: MemberAttemptStatus | null;
  attemptSubmitReason?: AttemptSubmitReason | null;
  lastSubmittedAt?: string | null;
  scoreStatus?: ScoreStatus | null;
  scoreBand?: ScoreBand | null;
  autoScore?: number | null;
  manualScore?: number | null;
  maxScore?: number | null;
  pendingManualCount?: number;
  finishedAttemptId?: string | null;
}

export interface CandidateInput {
  email: string;
  fullName: string;
}

export interface AddCandidatesRowResult {
  row: number;
  email: string;
  outcome: "ADDED" | "ALREADY_IN_GROUP";
}

export interface AddCandidatesResponse {
  added: number;
  skipped: number;
  rows: AddCandidatesRowResult[];
}

export interface IssuedInvitation {
  memberId: string;
  fullName: string;
  email: string;
  link: string;
  expiresAt: string;
}

export interface IssueInvitationsResponse {
  invitations: IssuedInvitation[];
}

export interface SendInvitationsResponse {
  scheduled: number;
}
