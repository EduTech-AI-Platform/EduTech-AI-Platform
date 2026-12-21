import { toDateTimeInput } from "./assessment.utils";

function timestamp(value: string): number {
  if (!/^[0-9]{4}-[0-9]{2}-[0-9]{2}T[0-9]{2}:[0-9]{2}$/.test(value) || Number(value.slice(0, 4)) < 1) return NaN;
  const time = new Date(value).getTime();
  // Reject calendar rollover (for example February 30) and nonexistent local times.
  return Number.isFinite(time) && toDateTimeInput(new Date(time).toISOString()) === value ? time : NaN;
}

export function validateReviewSchedule(opening: string, deadline: string, originalOpening?: string, now = Date.now()) {
  let openingError: string | undefined;
  let deadlineError: string | undefined;
  const start = opening ? timestamp(opening) : now;
  const end = deadline ? timestamp(deadline) : undefined;
  if (opening && !Number.isFinite(start)) openingError = "Enter a valid opening date and time.";
  else if (opening && start <= now && opening !== originalOpening)
    openingError = "Opening date must be in the future. Leave blank to open immediately.";
  if (end !== undefined && !Number.isFinite(end)) deadlineError = "Enter a valid end date and time.";
  else if (end !== undefined && end <= now) deadlineError = "End date must be in the future.";
  else if (end !== undefined && Number.isFinite(start) && end <= start) deadlineError = "End date must be after the opening date.";
  return { openingError, deadlineError };
}

export function reviewDateTimeMinimum(after?: string, now = Date.now()): string {
  const start = after ? timestamp(after) : NaN;
  return toDateTimeInput(new Date(Math.max(Math.floor(now / 60000 + 1) * 60000,
    Number.isFinite(start) ? start + 60000 : 0)).toISOString());
}
