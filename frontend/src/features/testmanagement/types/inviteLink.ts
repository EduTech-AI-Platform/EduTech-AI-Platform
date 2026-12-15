import type { GroupPhase } from "@/features/testmanagement/types/candidateGroup";

export type InviteLinkStatus = "ACTIVE" | "REVOKED";
export type LinkAudience = "EXTERNAL" | "INTERNAL";
export type EntryVerificationMode = "OPEN" | "CODE";

export interface ClassOptionDTO {
  id: number;
  code: string;
  name: string;
  status: string;
  traineeCount: number;
}

export interface RosterSyncDTO {
  added: number;
  removed: number;
  total: number;
}

export interface InviteLinkDTO {
  id: string;
  assessmentId: string;
  assessmentTitle: string;
  name: string;
  status: InviteLinkStatus;
  phase: GroupPhase;
  link: string;
  accessCode: string;
  startsAt?: string | null;
  endsAt?: string | null;
  maxParticipants: number;
  participantCount: number;
  ownerUserId?: number | null;
  ownerName?: string | null;
  passScorePercent?: number | null;
  highScorePercent?: number | null;
  audience?: LinkAudience;
  trainingClassId?: number | null;
  trainingClassName?: string | null;
  entryVerification?: EntryVerificationMode;
}

export interface SendLinkInvitationsRequest {
  memberIds: string[];
  timeZone: string;
}

export interface LinkInvitationResultDTO {
  scheduled: number;
  skippedTakingExam: number;
  skippedRevoked: number;
}

export interface UpdateInviteLinkRequest {
  name: string;
  startsAt?: string | null;
  endsAt?: string | null;
  maxParticipants: number;
  passScorePercent?: number | null;
  highScorePercent?: number | null;
}

export interface CreateInviteLinkRequest {
  name: string;
  startsAt?: string | null;
  endsAt?: string | null;
  maxParticipants?: number | null;
  passScorePercent?: number | null;
  highScorePercent?: number | null;
  audience?: LinkAudience;
  trainingClassId?: number | null;
}
