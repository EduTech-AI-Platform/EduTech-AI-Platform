import dayjs from "dayjs";

/**
 * Calculates working days (excluding Saturday and Sunday) between two dates.
 */
export function calculateWorkingDays(
  startDateStr?: string | null,
  endDateStr?: string | null
): number {
  if (!startDateStr || !endDateStr) return 1;

  const start = dayjs(startDateStr);
  const end = dayjs(endDateStr);

  if (!start.isValid() || !end.isValid() || start.isAfter(end)) return 1;

  let current = start;
  let count = 0;

  while (!current.isAfter(end)) {
    const dayOfWeek = current.day(); // 0: Sunday, 6: Saturday
    if (dayOfWeek !== 0 && dayOfWeek !== 6) {
      count++;
    }
    current = current.add(1, "day");
  }

  return Math.max(1, count);
}

/**
 * Calculates weighted training minutes according to actual working days.
 * Default 1 full-time day = 8 hours = 480 minutes.
 */
export function calculateWeightedMinutes(
  startDateStr?: string | null,
  endDateStr?: string | null,
  minutesPerDay = 480
): number {
  const days = calculateWorkingDays(startDateStr, endDateStr);
  return days * minutesPerDay;
}

/**
 * Formats duration into a readable string: e.g., "~6 training days (48h)"
 */
export function formatWeightedDuration(minutes?: number | null): string {
  if (!minutes || minutes <= 0) return "0 mins";
  const days = (minutes / 480).toFixed(1).replace(/\.0$/, "");
  const hours = Math.round(minutes / 60);
  return `~${days} training days (${hours}h)`;
}
