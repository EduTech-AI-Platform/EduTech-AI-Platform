export type GuestGroupPhase = "UPCOMING" | "ONGOING" | "ENDED";

export interface GuestEnterResponse {
  accessToken: string;
  accessTokenExpiresAt: string;
  serverTime: string;
  assessmentId: string;
  assessmentTitle: string;
  durationMinutes: number;
  candidateName: string;
  startsAt?: string | null;
  endsAt?: string | null;
  phase: GuestGroupPhase;
  maxAttempts: number | null;
  attemptsUsed: number;
  attemptInProgress: boolean;
  newAttemptClosesAt?: string | null;
}

export interface InviteLinkPreview {
  assessmentTitle: string;
  durationMinutes: number;
  maxAttempts: number | null;
  startsAt?: string | null;
  endsAt?: string | null;
  phase: GuestGroupPhase;
  serverTime: string;
  audience?: "EXTERNAL" | "INTERNAL";
}

export interface JoinInviteLinkPayload {
  fullName?: string;
  email: string;
}

export interface CodeDeliveryDTO {
  emailQueued: boolean;
  resendAfterSeconds: number;
  validForMinutes: number;
}

export interface GuestSession extends GuestEnterResponse {
  clockOffsetMs: number;
}
