import axios from "axios";
import type { MyAssessmentDTO } from "@/features/testmanagement/types/myAssessment";
import {
  formatSessionWindow,
  getGuestErrorMessage,
} from "@/features/testmanagement/utils/guestExam.utils";

const SIGN_IN_EXPIRED =
  "Your sign-in has expired. Sign in again, or enter your details below.";
const UNAUTHORIZED = 401;
const NO_TIME_LIMIT = "No time limit";

export type MyAssessmentState =
  | "IN_PROGRESS"
  | "UPCOMING"
  | "OUT_OF_ATTEMPTS"
  | "AVAILABLE";

export const STATE_LABEL: Record<MyAssessmentState, string> = {
  IN_PROGRESS: "In progress",
  UPCOMING: "Not open yet",
  OUT_OF_ATTEMPTS: "No attempts left",
  AVAILABLE: "Ready",
};

export const BUTTON_LABEL: Record<MyAssessmentState, string> = {
  IN_PROGRESS: "Continue",
  UPCOMING: "Not open yet",
  OUT_OF_ATTEMPTS: "No attempts left",
  AVAILABLE: "Begin assessment",
};

export function myAssessmentState(
  item: MyAssessmentDTO,
  nowMs: number,
): MyAssessmentState {
  if (item.attemptInProgress) return "IN_PROGRESS";
  if (item.startsAt && nowMs < Date.parse(item.startsAt)) return "UPCOMING";
  if (item.maxAttempts != null && item.attemptsUsed >= item.maxAttempts) {
    return "OUT_OF_ATTEMPTS";
  }
  return "AVAILABLE";
}

export function canOpen(state: MyAssessmentState): boolean {
  return state === "IN_PROGRESS" || state === "AVAILABLE";
}

export function attemptsText(item: MyAssessmentDTO): string {
  return item.maxAttempts == null
    ? "Attempts used: " + item.attemptsUsed
    : "Attempts used: " + item.attemptsUsed + " of " + item.maxAttempts;
}

export function durationText(item: MyAssessmentDTO): string {
  return item.durationMinutes != null
    ? item.durationMinutes + " minutes"
    : NO_TIME_LIMIT;
}

export function windowText(item: MyAssessmentDTO): string {
  return formatSessionWindow(item.startsAt, item.endsAt) ?? NO_TIME_LIMIT;
}

export function accountJoinError(failure: unknown): string {
  if (
    axios.isAxiosError(failure) &&
    failure.response?.status === UNAUTHORIZED
  ) {
    return SIGN_IN_EXPIRED;
  }
  return getGuestErrorMessage(failure, "We could not open your exam.");
}
