import type { GroupPhase } from "@/features/testmanagement/types/candidateGroup";

export type InviteLinkStatus = "ACTIVE" | "REVOKED";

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
}

export interface CreateInviteLinkRequest {
  name: string;
  startsAt?: string | null;
  endsAt?: string | null;
  maxParticipants?: number | null;
}
