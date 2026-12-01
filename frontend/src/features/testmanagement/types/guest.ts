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
  maxAttempts: number;
  attemptsUsed: number;
  attemptInProgress: boolean;
}

export interface InviteLinkPreview {
  assessmentTitle: string;
  durationMinutes: number;
  maxAttempts: number;
  startsAt?: string | null;
  endsAt?: string | null;
  phase: GuestGroupPhase;
  serverTime: string;
}

export interface JoinInviteLinkPayload {
  fullName: string;
  email: string;
}

export interface GuestSession extends GuestEnterResponse {
  clockOffsetMs: number;
}
