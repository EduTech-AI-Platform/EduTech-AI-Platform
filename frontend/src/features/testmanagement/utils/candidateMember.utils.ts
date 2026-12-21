import type { AttemptSubmitReason } from "@/features/testmanagement/types/candidateGroup";
import type {
  MemberEventDTO,
  MemberNameEntryDTO,
} from "@/features/testmanagement/types/candidateMember";

export const NAME_MIN = 2;
export const NAME_MAX = 150;
export const NOTE_MAX = 2000;
export const REASON_MIN = 3;
export const REASON_MAX = 300;

export const SUBMIT_REASON_LABEL: Record<AttemptSubmitReason, string> = {
  SESSION_CLOSED: "Session closed early",
  USER: "Submitted by candidate",
  TIMEOUT: "Time ran out",
};

export function durationText(seconds?: number | null): string {
  if (seconds == null) return "—";
  if (seconds < 60) return seconds + " s";
  const minutes = Math.floor(seconds / 60);
  if (minutes < 60) return minutes + " min";
  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;
  return rest === 0 ? hours + " h" : hours + " h " + rest + " min";
}

export function checkName(value: string): string | null {
  const name = value.trim().replace(/\s+/g, " ");
  if (name.length < NAME_MIN || name.length > NAME_MAX) {
    return "Use " + NAME_MIN + " to " + NAME_MAX + " characters.";
  }
  return null;
}

export function checkReason(value: string): string | null {
  const reason = value.trim();
  if (reason.length < REASON_MIN || reason.length > REASON_MAX) {
    return (
      "Give a reason of " + REASON_MIN + " to " + REASON_MAX + " characters."
    );
  }
  return null;
}

export function checkAmount(
  value: string,
  min: number,
  max: number,
): string | null {
  const number = Number(value);
  if (value.trim() === "" || !Number.isInteger(number)) {
    return "Enter a whole number.";
  }
  if (number < min || number > max) {
    return "Enter a number from " + min + " to " + max + ".";
  }
  return null;
}

export function otherNames(names: MemberNameEntryDTO[]): MemberNameEntryDTO[] {
  return names.filter((entry) => !entry.current);
}

export function timesText(times: number): string {
  return times === 1 ? "1 time" : times + " times";
}

export function eventText(event: MemberEventDTO): string {
  switch (event.type) {
    case "NAME_EDITED":
      return "Name changed: " + (event.detail ?? "");
    case "NAME_UPDATED_BY_CANDIDATE":
      return (
        "Candidate typed a new name before starting: " + (event.detail ?? "")
      );
    case "NOTE_ADDED":
      return "Added a note";
    case "ACCESS_REVOKED":
      return "Access revoked: " + (event.detail ?? "");
    case "ACCESS_REINSTATED":
      return "Access restored: " + (event.detail ?? "");
    case "EXTRA_ATTEMPT_GRANTED":
      return "Extra attempts granted: " + (event.detail ?? "");
    case "TIME_ADDED":
      return "Time added: " + (event.detail ?? "");
    case "ENTRY_CODE_ISSUED":
      return "Entry code issued. " + (event.detail ?? "");
  }
}
