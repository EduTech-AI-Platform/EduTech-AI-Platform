import axios from "axios";

export const SUBMIT_MAX_RETRIES = 6;
export const SUBMIT_RETRY_UNTIL_MS = 25_000;

const SUBMIT_RETRY_DELAYS_MS = [1000, 2000, 4000, 8000];

export function isTransientFailure(error: unknown): boolean {
  if (!axios.isAxiosError(error)) return false;
  if (!error.response) return true;
  const status = error.response.status;
  return status === 408 || status === 429 || status >= 500;
}

export function shouldRetrySubmit(
  failureCount: number,
  error: unknown,
  endsAt: number,
  now: number,
): boolean {
  return (
    failureCount < SUBMIT_MAX_RETRIES &&
    isTransientFailure(error) &&
    now < endsAt + SUBMIT_RETRY_UNTIL_MS
  );
}

export function submitRetryDelay(failureCount: number): number {
  return SUBMIT_RETRY_DELAYS_MS[
    Math.min(failureCount, SUBMIT_RETRY_DELAYS_MS.length - 1)
  ];
}
