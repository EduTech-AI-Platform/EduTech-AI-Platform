import type {
  AttemptSubmitReason,
  CandidateMemberDTO,
  MemberAttemptStatus,
  ScoreBand,
  ScoreStatus,
} from "@/features/testmanagement/types/candidateGroup";

export type MemberEventType =
  | "NAME_EDITED"
  | "NAME_UPDATED_BY_CANDIDATE"
  | "NOTE_ADDED"
  | "ACCESS_REVOKED"
  | "ACCESS_REINSTATED"
  | "EXTRA_ATTEMPT_GRANTED"
  | "TIME_ADDED"
  | "ENTRY_CODE_ISSUED";

export interface MemberAttemptDTO {
  id: string;
  number: number;
  status: MemberAttemptStatus;
  submitReason?: AttemptSubmitReason | null;
  startedAt?: string | null;
  submittedAt?: string | null;
  durationSeconds?: number | null;
  scoreStatus?: ScoreStatus | null;
  autoScore?: number | null;
  manualScore?: number | null;
  maxScore?: number | null;
  pendingManualCount: number;
  scoreBand?: ScoreBand | null;
}

export interface MemberNameEntryDTO {
  name: string;
  times: number;
  firstEnteredAt: string;
  lastEnteredAt: string;
  current: boolean;
}

export interface MemberNoteDTO {
  id: string;
  text: string;
  authorName?: string | null;
  writtenAt: string;
}

export interface MemberEventDTO {
  type: MemberEventType;
  actorName?: string | null;
  detail?: string | null;
  occurredAt: string;
}

export interface CandidateMemberDetailDTO {
  linkId: string;
  linkName: string;
  assessmentId: string;
  assessmentTitle: string;
  passScorePercent?: number | null;
  highScorePercent?: number | null;
  member: CandidateMemberDTO;
  firstJoinedAt?: string | null;
  timesJoined: number;
  extraAttempts: number;
  openAttemptDeadline?: string | null;
  nameLocked: boolean;
  attempts: MemberAttemptDTO[];
  names: MemberNameEntryDTO[];
  notes: MemberNoteDTO[];
  activity: MemberEventDTO[];
  gradesAvailable: boolean;
  entryVerification?: "OPEN" | "CODE";
  possibleDuplicates?: DuplicateDTO[];
}

export interface DuplicateDTO {
  memberId: string;
  linkId: string;
  linkName: string;
  fullName: string;
  email: string;
}

export interface EntryCodeDTO {
  code: string;
  expiresAt: string;
}
