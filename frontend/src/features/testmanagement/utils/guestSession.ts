import type {
  GuestEnterResponse,
  GuestSession,
} from "@/features/testmanagement/types/guest";

const STORAGE_KEY = "exam.guest.session";

let memorySession: GuestSession | null = null;

function isSession(value: unknown): value is GuestSession {
  if (typeof value !== "object" || value === null) return false;
  const candidate = value as Partial<GuestSession>;
  return (
    typeof candidate.accessToken === "string" &&
    typeof candidate.accessTokenExpiresAt === "string" &&
    typeof candidate.assessmentId === "string" &&
    (candidate.startsAt == null || typeof candidate.startsAt === "string") &&
    (candidate.endsAt == null || typeof candidate.endsAt === "string") &&
    (candidate.newAttemptClosesAt == null || typeof candidate.newAttemptClosesAt === "string") &&
    typeof candidate.clockOffsetMs === "number"
  );
}

function persist(session: GuestSession | null) {
  memorySession = session;
  try {
    if (session) {
      sessionStorage.setItem(STORAGE_KEY, JSON.stringify(session));
    } else {
      sessionStorage.removeItem(STORAGE_KEY);
    }
  } catch {
    return;
  }
}

export function guestNow(session: Pick<GuestSession, "clockOffsetMs">): number {
  return Date.now() + session.clockOffsetMs;
}

export function saveGuestSession(entered: GuestEnterResponse): GuestSession {
  const session: GuestSession = {
    ...entered,
    clockOffsetMs: Date.parse(entered.serverTime) - Date.now(),
  };
  persist(session);
  return session;
}

export function readGuestSession(): GuestSession | null {
  let stored: GuestSession | null = null;
  try {
    const raw = sessionStorage.getItem(STORAGE_KEY);
    const parsed: unknown = raw ? JSON.parse(raw) : null;
    stored = isSession(parsed) ? parsed : null;
  } catch {
    stored = null;
  }
  const session = stored ?? memorySession;
  if (!session) return null;
  if (Date.parse(session.accessTokenExpiresAt) <= guestNow(session)) {
    persist(null);
    return null;
  }
  return session;
}

export function updateGuestSession(
  update: (
    current: GuestSession,
  ) => Partial<Pick<GuestSession, "attemptsUsed" | "attemptInProgress">>,
): GuestSession | null {
  const current = readGuestSession();
  if (!current) return null;
  const next = { ...current, ...update(current) };
  persist(next);
  return next;
}

export function clearGuestSession() {
  persist(null);
}
