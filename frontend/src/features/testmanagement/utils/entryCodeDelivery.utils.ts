import type { CodeDeliveryDTO } from "@/features/testmanagement/types/guest";

const CODE_LENGTH = 6;
const MS_PER_SECOND = 1000;

export function codeSentMessage(
  delivery: CodeDeliveryDTO,
  email: string,
): string {
  const validFor = "A code works for " + delivery.validForMinutes + " minutes.";
  if (delivery.emailQueued) {
    return (
      "We sent a " + CODE_LENGTH + "-digit code to " + email + ". " + validFor
    );
  }
  return (
    "No email was sent. If your teacher gave you a code, enter it below. " +
    validFor
  );
}

export function resendLabel(secondsLeft: number): string {
  return secondsLeft > 0
    ? "Send a new code in " + secondsLeft + " s"
    : "Send a new code";
}

export function deadlineAfter(seconds: number, nowMs: number): number {
  return nowMs + seconds * MS_PER_SECOND;
}

export function secondsLeftUntil(deadlineMs: number, nowMs: number): number {
  return Math.max(0, Math.ceil((deadlineMs - nowMs) / MS_PER_SECOND));
}
