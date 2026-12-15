import axios from "axios";
import type {
  GuestGroupPhase,
  GuestSession,
} from "@/features/testmanagement/types/guest";

export const SESSION_EXPIRED =
  "Your exam session has expired. Open the link from your invitation email again.";
export const ACCESS_WITHDRAWN =
  "Your access to this exam is no longer valid. If you received a newer invitation, open the link in that email.";
export const LINK_NOT_VALID =
  "This link is not valid or the exam session has ended. Ask your examiner for a new link.";
export const ENTRANCE_BUSY =
  "The exam entrance is temporarily unavailable. Please try again in a moment.";
export const CONNECTION_LOST =
  "Cannot reach the server. Check your connection and try again.";

export type LandingState =
  | "ended"
  | "resume"
  | "upcoming"
  | "completed"
  | "late"
  | "ready";

function validationReasons(data: unknown): string[] {
  const errors = (data as { errors?: unknown } | undefined)?.errors;
  if (typeof errors !== "object" || errors === null) return [];
  return Object.values(errors).flatMap((value) =>
    Array.isArray(value)
      ? value.filter(
          (item): item is string =>
            typeof item === "string" && item.trim() !== "",
        )
      : [],
  );
}

export function getGuestErrorMessage(error: unknown, fallback: string): string {
  if (axios.isAxiosError(error)) {
    if (!error.response) return CONNECTION_LOST;
    const status = error.response.status;
    const data = error.response.data as { message?: string } | undefined;
    const message = data?.message;
    if (status === 401) return SESSION_EXPIRED;
    if (status === 403) return ACCESS_WITHDRAWN;
    if (status === 404) return message ?? LINK_NOT_VALID;
    if (status === 503) return message ?? ENTRANCE_BUSY;
    const reasons = validationReasons(data);
    if (reasons.length > 0) return reasons.join(" · ");
    return message ?? fallback;
  }
  return fallback;
}

export function isRetryableEntranceError(error: unknown): boolean {
  if (!axios.isAxiosError(error)) return false;
  return !error.response || error.response.status >= 500;
}

export function phaseAt(
  session: Pick<GuestSession, "startsAt" | "endsAt">,
  nowMs: number,
): GuestGroupPhase {
  if (session.startsAt && nowMs < Date.parse(session.startsAt)) {
    return "UPCOMING";
  }
  if (session.endsAt && nowMs >= Date.parse(session.endsAt)) return "ENDED";
  return "ONGOING";
}

export function landingState(
  session: GuestSession,
  nowMs: number,
): LandingState {
  const phase = phaseAt(session, nowMs);
  if (phase === "ENDED") return "ended";
  if (session.attemptInProgress) return "resume";
  if (phase === "UPCOMING") return "upcoming";
  if (session.maxAttempts != null && session.attemptsUsed >= session.maxAttempts) return "completed";
  if (session.newAttemptClosesAt && nowMs >= Date.parse(session.newAttemptClosesAt)) return "late";
  return "ready";
}

export function minutesYouWillHave(
  session: GuestSession,
  nowMs: number,
): number {
  if (!session.endsAt) return session.durationMinutes;
  const untilClose = Math.ceil((Date.parse(session.endsAt) - nowMs) / 60000);
  return Math.max(0, Math.min(session.durationMinutes, untilClose));
}

export function formatCountdown(milliseconds: number): string {
  const total = Math.max(0, Math.ceil(milliseconds / 1000));
  const days = Math.floor(total / 86400);
  const rest = total % 86400;
  const clock = [
    Math.floor(rest / 3600),
    Math.floor((rest % 3600) / 60),
    rest % 60,
  ]
    .map((part) => String(part).padStart(2, "0"))
    .join(":");
  return days > 0 ? days + "d " + clock : clock;
}

const dayFormat: Intl.DateTimeFormatOptions = {
  weekday: "short",
  day: "2-digit",
  month: "short",
  year: "numeric",
};
const timeFormat: Intl.DateTimeFormatOptions = {
  hour: "2-digit",
  minute: "2-digit",
};

function zoneName(date: Date): string {
  const part = new Intl.DateTimeFormat("en-GB", { timeZoneName: "short" })
    .formatToParts(date)
    .find((item) => item.type === "timeZoneName");
  return part ? part.value : "";
}

export function formatSessionWindow(
  startsAt?: string | null,
  endsAt?: string | null,
): string | null {
  if (!startsAt || !endsAt) {
    const single = startsAt ?? endsAt;
    if (!single) return null;
    const moment = new Date(single);
    const text =
      moment.toLocaleDateString("en-GB", dayFormat) +
      ", " +
      moment.toLocaleTimeString("en-GB", timeFormat);
    const zone = zoneName(moment);
    const label = (startsAt ? "From " : "Until ") + text;
    return zone ? label + " (" + zone + ")" : label;
  }
  const start = new Date(startsAt);
  const end = new Date(endsAt);
  const startDay = start.toLocaleDateString("en-GB", dayFormat);
  const endDay = end.toLocaleDateString("en-GB", dayFormat);
  const startTime = start.toLocaleTimeString("en-GB", timeFormat);
  const endTime = end.toLocaleTimeString("en-GB", timeFormat);
  const zone = zoneName(start);
  const range =
    startDay === endDay
      ? startDay + ", " + startTime + " – " + endTime
      : startDay + ", " + startTime + " – " + endDay + ", " + endTime;
  return zone ? range + " (" + zone + ")" : range;
}
