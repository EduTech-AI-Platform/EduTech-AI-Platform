import dayjs from "dayjs";
import { COLOR_PALETTES } from "./calendar-colors";
import isoWeek from "dayjs/plugin/isoWeek";
import utc from "dayjs/plugin/utc";
import timezone from "dayjs/plugin/timezone";
import type { StudentScheduleItem } from "../types/student-schedule.types";

dayjs.extend(isoWeek);
dayjs.extend(utc);
dayjs.extend(timezone);

export const scheduleNow = () => dayjs().tz("Asia/Ho_Chi_Minh").locale("en");
export const sessionDateLabel = (date: string) => dayjs(date).locale("en").format("dddd, MMMM D, YYYY");

export function scheduleDate(value?: string | null) {
  return value && /^\d{4}-\d{2}-\d{2}$/.test(value) && dayjs(value).isValid() && dayjs(value).format("YYYY-MM-DD") === value
    ? dayjs(value).locale("en") : scheduleNow().startOf("day");
}

export function timeMinutes(value: string | null) {
  if (!value || !/^([01]\d|2[0-3]):[0-5]\d(?::[0-5]\d(?:\.\d+)?)?$/.test(value)) return null;
  const [hours, minutes] = value.split(":").map(Number);
  return hours * 60 + minutes;
}

export function timedRange(item: StudentScheduleItem): { start: number; end: number } | null {
  const start = timeMinutes(item.fromTime);
  const end = timeMinutes(item.toTime);
  return start !== null && end !== null && end > start ? { start, end } : null;
}

export const sessionTime = (item: StudentScheduleItem) => timedRange(item)
  ? `${item.fromTime!.slice(0, 5)} – ${item.toTime!.slice(0, 5)}` : "Time to be confirmed";

export const sessionTeacher = (item: StudentScheduleItem) => item.picName?.trim() || item.trainerNames.join(", ") || "Instructor to be confirmed";

export const classPalette = (id: number) => COLOR_PALETTES[Math.abs(id) % COLOR_PALETTES.length];
export const classColor = (id: number) => {
  const palette = classPalette(id);
  return `${palette.pillBg} ${palette.pillBorder} ${palette.pillText}`;
};

/** Assign lanes within connected overlap groups; touching endpoints use the same lane. */
export function layoutSessions(items: StudentScheduleItem[]) {
  const ranges = items.flatMap(item => {
    const range = timedRange(item);
    return range ? [{ item, ...range }] : [];
  }).sort((a, b) => a.start - b.start || a.end - b.end || a.item.id - b.item.id);
  const result: { item: StudentScheduleItem; start: number; end: number; lane: number; lanes: number }[] = [];
  let cursor = 0;
  while (cursor < ranges.length) {
    const group: typeof ranges = [ranges[cursor++]];
    let end = group[0].end;
    while (cursor < ranges.length && ranges[cursor].start < end) {
      end = Math.max(end, ranges[cursor].end);
      group.push(ranges[cursor++]);
    }
    const laneEnds: number[] = [];
    const positions = group.map(range => {
      let lane = laneEnds.findIndex(laneEnd => laneEnd <= range.start);
      if (lane === -1) lane = laneEnds.length;
      laneEnds[lane] = range.end;
      return { ...range, lane };
    });
    result.push(...positions.map(position => ({ ...position, lanes: laneEnds.length })));
  }
  return result;
}
