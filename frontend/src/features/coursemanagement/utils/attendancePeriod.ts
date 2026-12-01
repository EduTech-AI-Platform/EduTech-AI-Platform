import type { Slot } from "../api/attendance.api";

export type ViewMode = "week" | "month" | "full";

export interface PeriodRange {
  startDate: string; // YYYY-MM-DD
  endDate: string;   // YYYY-MM-DD
}

export interface DayGroup {
  date: string;
  dayLabel: string;
  slots: Slot[];
}

const MONTH_NAMES = [
  "Jan", "Feb", "Mar", "Apr", "May", "Jun",
  "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"
];

const DAY_NAMES = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

/**
 * Parses a YYYY-MM-DD string into a Date in local time.
 * Avoids any timezone shift associated with `new Date("YYYY-MM-DD")`.
 */
export function parseLocalDate(dateStr: string): Date {
  const [y, m, d] = dateStr.split("-").map(Number);
  return new Date(y, m - 1, d);
}

/**
 * Formats a local Date object into a YYYY-MM-DD string.
 */
export function formatToYYYYMMDD(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

/**
 * Returns Monday to Sunday range for the week containing `dateOrStr`.
 */
export function getWeekRange(dateOrStr: Date | string): PeriodRange {
  const date = typeof dateOrStr === "string" ? parseLocalDate(dateOrStr) : new Date(dateOrStr.getFullYear(), dateOrStr.getMonth(), dateOrStr.getDate());
  const day = date.getDay(); // 0 = Sunday, 1 = Monday, ...
  const diffToMonday = day === 0 ? -6 : 1 - day;
  const monday = new Date(date.getFullYear(), date.getMonth(), date.getDate() + diffToMonday);
  const sunday = new Date(monday.getFullYear(), monday.getMonth(), monday.getDate() + 6);
  return {
    startDate: formatToYYYYMMDD(monday),
    endDate: formatToYYYYMMDD(sunday),
  };
}

/**
 * Returns 1st day to last day of month for the month containing `dateOrStr`.
 */
export function getMonthRange(dateOrStr: Date | string): PeriodRange {
  const date = typeof dateOrStr === "string" ? parseLocalDate(dateOrStr) : new Date(dateOrStr.getFullYear(), dateOrStr.getMonth(), dateOrStr.getDate());
  const firstDay = new Date(date.getFullYear(), date.getMonth(), 1);
  const lastDay = new Date(date.getFullYear(), date.getMonth() + 1, 0);
  return {
    startDate: formatToYYYYMMDD(firstDay),
    endDate: formatToYYYYMMDD(lastDay),
  };
}

/**
 * Shifts the period by +1 or -1 week or month.
 */
export function shiftPeriod(currentRange: PeriodRange, mode: ViewMode, delta: 1 | -1): PeriodRange {
  if (mode === "week") {
    const monday = parseLocalDate(currentRange.startDate);
    const newMonday = new Date(monday.getFullYear(), monday.getMonth(), monday.getDate() + delta * 7);
    const newSunday = new Date(newMonday.getFullYear(), newMonday.getMonth(), newMonday.getDate() + 6);
    return {
      startDate: formatToYYYYMMDD(newMonday),
      endDate: formatToYYYYMMDD(newSunday),
    };
  }
  if (mode === "month") {
    const firstDay = parseLocalDate(currentRange.startDate);
    const newFirstDay = new Date(firstDay.getFullYear(), firstDay.getMonth() + delta, 1);
    const newLastDay = new Date(newFirstDay.getFullYear(), newFirstDay.getMonth() + 1, 0);
    return {
      startDate: formatToYYYYMMDD(newFirstDay),
      endDate: formatToYYYYMMDD(newLastDay),
    };
  }
  return currentRange;
}

/**
 * Determines the initial anchor date when opening the attendance tab.
 * - If today is within class range (first slot date to last slot date), returns today.
 * - If before start, returns first slot date.
 * - If after end, returns last slot date.
 */
export function getInitialAnchor(slots: Slot[], todayStr?: string): string {
  const today = todayStr ?? formatToYYYYMMDD(new Date());
  if (!slots || slots.length === 0) return today;

  const firstSlotDate = slots[0].date;
  const lastSlotDate = slots[slots.length - 1].date;

  if (today < firstSlotDate) {
    return firstSlotDate;
  }
  if (today > lastSlotDate) {
    return lastSlotDate;
  }
  return today;
}

/**
 * Calculates Week N (1-based) counting from the week containing the first slot.
 */
export function getWeekNumber(currentWeekStartDate: string, firstSlotDate: string): number {
  const firstSlotWeek = getWeekRange(firstSlotDate);
  const date1 = parseLocalDate(firstSlotWeek.startDate);
  const date2 = parseLocalDate(currentWeekStartDate);
  const diffDays = Math.round((date2.getTime() - date1.getTime()) / (1000 * 60 * 60 * 24));
  return Math.round(diffDays / 7) + 1;
}

/**
 * Formats period label according to the view mode and locale requirements.
 * - Week: "02 Nov 2026 – 08 Nov 2026 (Week 1)"
 * - Month: "Nov 2026"
 * - Full course: "Full course"
 */
export function formatPeriodLabel(
  range: PeriodRange,
  mode: ViewMode,
  weekNumber?: number
): string {
  if (mode === "full") {
    return "Full course";
  }
  if (mode === "month") {
    const [y, m] = range.startDate.split("-").map(Number);
    return `${MONTH_NAMES[m - 1]} ${y}`;
  }

  // Week mode
  const [y1, m1, d1] = range.startDate.split("-").map(Number);
  const [y2, m2, d2] = range.endDate.split("-").map(Number);
  const startStr = `${String(d1).padStart(2, "0")} ${MONTH_NAMES[m1 - 1]} ${y1}`;
  const endStr = `${String(d2).padStart(2, "0")} ${MONTH_NAMES[m2 - 1]} ${y2}`;
  const weekSuffix = weekNumber !== undefined ? ` (Week ${weekNumber})` : "";
  return `${startStr} – ${endStr}${weekSuffix}`;
}

/**
 * Formats day header label: "Mon 02/11", "Tue 03/11", etc.
 */
export function formatDayHeader(dateStr: string): string {
  const [y, m, d] = dateStr.split("-").map(Number);
  const date = new Date(y, m - 1, d);
  const dayName = DAY_NAMES[date.getDay()];
  const dd = String(d).padStart(2, "0");
  const mm = String(m).padStart(2, "0");
  return `${dayName} ${dd}/${mm}`;
}

/**
 * Formats section header: "Morning" (1), "Afternoon" (2), or "Section N".
 */
export function formatSectionHeader(sectionNo: number): string {
  if (sectionNo === 1) return "Morning";
  if (sectionNo === 2) return "Afternoon";
  return `Section ${sectionNo}`;
}

/**
 * Checks whether user can navigate to previous period.
 */
export function canNavigatePrev(range: PeriodRange, mode: ViewMode, firstSlotDate?: string): boolean {
  if (!firstSlotDate || mode === "full") return false;
  if (mode === "week") {
    const firstWeek = getWeekRange(firstSlotDate);
    return range.startDate > firstWeek.startDate;
  }
  if (mode === "month") {
    const firstMonth = getMonthRange(firstSlotDate);
    return range.startDate > firstMonth.startDate;
  }
  return false;
}

/**
 * Checks whether user can navigate to next period.
 */
export function canNavigateNext(range: PeriodRange, mode: ViewMode, lastSlotDate?: string): boolean {
  if (!lastSlotDate || mode === "full") return false;
  if (mode === "week") {
    const lastWeek = getWeekRange(lastSlotDate);
    return range.endDate < lastWeek.endDate;
  }
  if (mode === "month") {
    const lastMonth = getMonthRange(lastSlotDate);
    return range.endDate < lastMonth.endDate;
  }
  return false;
}

/**
 * Groups slots by date to render the 2-tier header.
 */
export function groupSlotsByDate(slots: Slot[]): DayGroup[] {
  const map = new Map<string, Slot[]>();
  for (const slot of slots) {
    const existing = map.get(slot.date);
    if (existing) {
      existing.push(slot);
    } else {
      map.set(slot.date, [slot]);
    }
  }

  const groups: DayGroup[] = [];
  for (const [date, groupSlots] of map.entries()) {
    groupSlots.sort((a, b) => a.sectionNo - b.sectionNo);
    groups.push({
      date,
      dayLabel: formatDayHeader(date),
      slots: groupSlots,
    });
  }
  return groups;
}

/**
 * Filters slots within the specified period range.
 */
export function filterSlotsInRange(slots: Slot[], range: PeriodRange, mode: ViewMode): Slot[] {
  if (mode === "full") return slots;
  return slots.filter((slot) => slot.date >= range.startDate && slot.date <= range.endDate);
}
