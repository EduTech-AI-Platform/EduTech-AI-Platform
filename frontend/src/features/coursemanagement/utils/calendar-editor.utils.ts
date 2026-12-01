import type { SlotSectionOption } from "../api/calendar.api";
import type {
  CalendarBlockResponse,
  CalendarBlockUpdateRequest,
  CalendarDetailResponse,
  ContributionType,
  EditableActivity,
  EditableBlock,
  EditableDay,
} from "../types/calendar.types";
import type { TrainingRoomOption } from "../types/training-room.types";

export interface UserOption {
  id: number;
  name: string;
}

export const CONTRIBUTION_TYPE_OPTIONS: { value: ContributionType; label: string }[] = [
  { value: "ADMINISTRATION", label: "Administration" },
  { value: "LECTURE", label: "Lecture" },
  { value: "TEST_QUIZ", label: "Test/Quiz" },
  { value: "ASSIGNMENT_LAB", label: "Assignment/Lab" },
  { value: "CLASS_MEETING", label: "Class Meeting" },
  { value: "MARK", label: "Mark" },
];

let uidCounter = 0;
export function newUid(prefix = "k"): string {
  uidCounter += 1;
  return `${prefix}-${Date.now().toString(36)}-${uidCounter.toString(36)}`;
}

/* ------------------------------------------------------------------ */
/* Formatting helpers                                                  */
/* ------------------------------------------------------------------ */

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

/** 2026-06-18 -> 18-Jun-2026 */
export function formatDisplayDate(iso?: string | null): string {
  if (!iso) return "TBD";
  const [y, m, d] = iso.split("-");
  const monthIdx = Number(m) - 1;
  if (!y || !d || monthIdx < 0 || monthIdx > 11) return iso;
  return `${d}-${MONTHS[monthIdx]}-${y}`;
}

/** "08:00:00" -> "08h00" */
export function formatTimeShort(time?: string | null): string {
  if (!time) return "";
  const [h, m] = time.split(":");
  return `${h}h${m ?? "00"}`;
}

export function formatSectionLabel(s: SlotSectionOption): string {
  return `${s.sectionNo} (${formatTimeShort(s.startTime)} - ${formatTimeShort(s.endTime)})`;
}

export function sectionDuration(s: SlotSectionOption): number {
  if (s.durationMinutes != null) return s.durationMinutes;
  const toMin = (t: string) => {
    const [h, m] = t.split(":").map(Number);
    return h * 60 + (m || 0);
  };
  return toMin(s.endTime) - toMin(s.startTime);
}

/* ------------------------------------------------------------------ */
/* Mapping API <-> editable state                                      */
/* ------------------------------------------------------------------ */

export function toEditableBlocks(detail: CalendarDetailResponse): EditableBlock[] {
  return detail.calendarBlocks.map((b) => ({
    uid: newUid("b"),
    id: b.id,
    classTopicId: b.classTopicId,
    blockType: b.blockType,
    title: b.title,
    sequenceNo: b.sequenceNo,
    slotPatternId: b.slotPatternId,
    startSectionNo: b.startSectionNo || 1,
    prerequisiteBlockId: b.prerequisiteBlockId,
    trainerIds: b.trainers.map((t) => t.id),
    mentorIds: b.mentors.map((m) => m.id),
    startDate: b.startDate,
    endDate: b.endDate,
    days: b.calendarDays.map((d) => ({
      uid: newUid("d"),
      id: d.id,
      dayNo: d.dayNo,
      name: d.name,
      date: d.date,
      dayOfWeek: d.dayOfWeek,
      isOffDay: d.isOffDay,
      isFixedDate: d.isFixedDate,
      sourceTopicSessionId: d.sourceTopicSessionId,
      activities: (d.scheduledActivities || []).map((a) => ({
        uid: newUid("a"),
        id: a.id,
        orderNo: a.orderNo,
        name: a.name,
        picId: a.picId,
        contributionType: a.contributionType,
        trainingFormatId: a.trainingFormatId,
        durationMinutes: a.durationMinutes,
        slotSectionId: a.slotSectionId,
        fromTime: a.fromTime,
        toTime: a.toTime,
        trainingRoomId: a.trainingRoomId != null ? Number(a.trainingRoomId) : undefined,
        trainingRoomCode: a.trainingRoomCode || undefined,
        trainingRoomName: a.trainingRoomName || undefined,
        venue: a.trainingRoomName || (a.venue && a.venue !== "Main Hall" ? a.venue : undefined),
        notes: a.notes,
        sourceTopicActivityId: a.sourceTopicActivityId,
      })),
    })),
  }));
}

export function toSingleEditableBlock(b: CalendarBlockResponse, sequenceNo = 1): EditableBlock {
  return {
    uid: newUid("b"),
    id: b.id,
    classTopicId: b.classTopicId,
    blockType: b.blockType,
    title: b.title,
    sequenceNo,
    slotPatternId: b.slotPatternId,
    startSectionNo: b.startSectionNo || 1,
    prerequisiteBlockId: b.prerequisiteBlockId,
    trainerIds: (b.trainers || []).map((t) => t.id),
    mentorIds: (b.mentors || []).map((m) => m.id),
    startDate: b.startDate,
    endDate: b.endDate,
    days: (b.calendarDays || []).map((d) => ({
      uid: newUid("d"),
      id: d.id,
      dayNo: d.dayNo,
      name: d.name,
      date: d.date,
      dayOfWeek: d.dayOfWeek,
      isOffDay: d.isOffDay,
      isFixedDate: d.isFixedDate,
      sourceTopicSessionId: d.sourceTopicSessionId,
      activities: (d.scheduledActivities || []).map((a) => ({
        uid: newUid("a"),
        id: a.id,
        orderNo: a.orderNo,
        name: a.name,
        picId: a.picId,
        contributionType: a.contributionType,
        trainingFormatId: a.trainingFormatId,
        durationMinutes: a.durationMinutes,
        slotSectionId: a.slotSectionId,
        fromTime: a.fromTime,
        toTime: a.toTime,
        trainingRoomId: a.trainingRoomId != null ? Number(a.trainingRoomId) : undefined,
        trainingRoomCode: a.trainingRoomCode || undefined,
        trainingRoomName: a.trainingRoomName || undefined,
        venue: a.trainingRoomName || (a.venue && a.venue !== "Main Hall" ? a.venue : undefined),
        notes: a.notes,
        sourceTopicActivityId: a.sourceTopicActivityId,
      })),
    })),
  };
}

/** Strip client-only fields (uid, startDate, endDate) and re-index orderNo. */
export function toPayloadBlocks(
  blocks: EditableBlock[],
  roomOptions?: TrainingRoomOption[]
): CalendarBlockUpdateRequest[] {
  return blocks.map((b) => {
    // eslint-disable-next-line @typescript-eslint/no-unused-vars
    const { uid, startDate, endDate, days, ...rest } = b;
    return {
      ...rest,
      days: days.map((d) => {
        // eslint-disable-next-line @typescript-eslint/no-unused-vars
        const { uid: _dUid, activities, ...dRest } = d;
        return {
          ...dRest,
          activities: activities.map((a, idx) => {
            // eslint-disable-next-line @typescript-eslint/no-unused-vars
            const { uid: _aUid, ...aRest } = a;
            let roomId: number | undefined =
              a.trainingRoomId != null && !Number.isNaN(Number(a.trainingRoomId))
                ? Number(a.trainingRoomId)
                : undefined;
            let roomCode = a.trainingRoomCode?.trim() || undefined;
            let roomName = a.trainingRoomName?.trim() || undefined;
            let venue = a.trainingRoomName?.trim() || a.venue?.trim() || undefined;

            if (roomOptions && roomOptions.length > 0) {
              let matched: TrainingRoomOption | undefined;

              // 1. Match by numeric ID
              if (roomId != null) {
                matched = roomOptions.find((r) => Number(r.id) === roomId);
              }

              // 2. Match by Code
              if (!matched && roomCode) {
                const targetCode = roomCode.toLowerCase();
                matched = roomOptions.find((r) => r.code?.toLowerCase() === targetCode);
              }

              // 3. Match by Name or Venue (flexible matching including building)
              if (!matched && (roomName || venue)) {
                const target = (roomName || venue || "").toLowerCase();
                matched = roomOptions.find((r) => {
                  if (!r.name) return false;
                  const rName = r.name.toLowerCase();
                  const rFull = `${r.name} ${r.building ? `(${r.building})` : ""}`.toLowerCase();
                  return (
                    rName === target ||
                    rFull === target ||
                    target.startsWith(rName) ||
                    target.includes(rName) ||
                    rName.includes(target)
                  );
                });
              }

              if (matched) {
                roomId = Number(matched.id);
                roomCode = matched.code;
                roomName = matched.name;
                venue = matched.name;
              }
            }

            console.log(`[toPayloadBlocks] Activity "${a.name}":`, {
              input: { id: a.trainingRoomId, code: a.trainingRoomCode, name: a.trainingRoomName, venue: a.venue },
              output: { trainingRoomId: roomId, trainingRoomCode: roomCode, trainingRoomName: roomName, venue: roomName || venue },
            });

            return {
              ...aRest,
              orderNo: idx + 1,
              trainingRoomId: roomId,
              trainingRoomCode: roomCode,
              trainingRoomName: roomName,
              venue: roomName || venue,
            };
          }),
        };
      }),
    };
  });
}

/**
 * Merge the recalculated values returned by `recalculate-preview` into the editable state:
 * block start/end, day date/dayOfWeek and each activity's section + time.
 */
export function mergePreview(
  current: EditableBlock[],
  preview: CalendarDetailResponse
): EditableBlock[] {
  return preview.calendarBlocks.reduce<EditableBlock[]>((acc, pb, bIdx) => {
    const cur = current[bIdx];
    if (!cur) return acc;
    acc.push({
      ...cur,
      startDate: pb.startDate,
      endDate: pb.endDate,
      days: pb.calendarDays.reduce<EditableDay[]>((dAcc, pd, dIdx) => {
        const curDay = cur.days[dIdx];
        if (!curDay) return dAcc;
        dAcc.push({
          ...curDay,
          dayNo: pd.dayNo,
          date: pd.date,
          dayOfWeek: pd.dayOfWeek,
          isOffDay: pd.isOffDay,
          isFixedDate: pd.isFixedDate ?? curDay.isFixedDate,
          activities: curDay.activities.map((a, aIdx) => {
            const pa = pd.scheduledActivities?.[aIdx];
            if (!pa) return a;
            return {
              ...a,
              slotSectionId: pa.slotSectionId,
              fromTime: pa.fromTime,
              toTime: pa.toTime,
              trainingRoomId:
                a.trainingRoomId ?? (pa.trainingRoomId != null ? Number(pa.trainingRoomId) : undefined),
              trainingRoomCode: a.trainingRoomCode ?? pa.trainingRoomCode ?? undefined,
              trainingRoomName: a.trainingRoomName ?? pa.trainingRoomName ?? undefined,
              venue: a.venue ?? pa.venue ?? pa.trainingRoomName ?? undefined,
            };
          }),
        });
        return dAcc;
      }, []),
    });
    return acc;
  }, []);
}

/* ------------------------------------------------------------------ */
/* Section helpers                                                     */
/* ------------------------------------------------------------------ */

/** Sections of a slot pattern that apply to the given day of week. If unknown, returns sections of the first day in pattern. */
export function sectionsForDay(
  all: SlotSectionOption[] | undefined,
  dayOfWeek?: string
): SlotSectionOption[] {
  if (!all || all.length === 0) return [];
  if (dayOfWeek) {
    const filtered = all.filter((s) => s.dayOfWeek === dayOfWeek);
    if (filtered.length > 0) return [...filtered].sort((a, b) => a.sectionNo - b.sectionNo);
  }
  // When dayOfWeek is unknown, take distinct sections of the first available day
  const firstDay = all[0].dayOfWeek;
  const sameDay = all.filter((s) => s.dayOfWeek === firstDay);
  return [...sameDay].sort((a, b) => a.sectionNo - b.sectionNo);
}

/**
 * Spread activities over the day's sections in order: when an activity does not fit in the
 * remaining time of the current section, it moves to the next one (e.g. 4h + 4h => Section 1 + 2).
 */
export function autoAssignSections(
  activities: EditableActivity[],
  sections: SlotSectionOption[]
): EditableActivity[] {
  if (!sections.length) return activities;
  let si = 0;
  let used = 0;
  return activities.map((a) => {
    const dur = a.durationMinutes ?? 0;
    while (si < sections.length - 1 && used > 0 && used + dur > sectionDuration(sections[si])) {
      si += 1;
      used = 0;
    }
    const sec = sections[si];
    used += dur;
    return { ...a, slotSectionId: sec.id, fromTime: sec.startTime, toTime: sec.endTime };
  });
}

export function createDefaultActivity(
  sections: SlotSectionOption[],
  partial: Partial<EditableActivity> = {}
): EditableActivity {
  const sec = sections[0];
  return {
    uid: newUid("a"),
    orderNo: 1,
    name: "",
    contributionType: "LECTURE",
    durationMinutes: sec ? sectionDuration(sec) : 240,
    slotSectionId: sec?.id,
    fromTime: sec?.startTime,
    toTime: sec?.endTime,
    ...partial,
  };
}

/**
 * Create default activities for a full learning day based on its available sections.
 * Full Time (morning + afternoon sections) -> 2 activities: Lecture (Section 1) + Lab/Assignment (Section 2).
 * Part Time (1 section) -> 1 activity: Lecture (Section 1).
 */
export function createDefaultActivitiesForDay(
  sections: SlotSectionOption[],
  dayTitle?: string
): EditableActivity[] {
  if (!sections || sections.length === 0) {
    return [
      createDefaultActivity([], {
        orderNo: 1,
        name: dayTitle ? `${dayTitle} - Lecture` : "General Learning & Review",
      }),
    ];
  }

  // Get unique sections by sectionNo
  const distinctSections = Array.from(
    new Map(sections.map((s) => [s.sectionNo, s])).values()
  ).sort((a, b) => a.sectionNo - b.sectionNo);

  return distinctSections.map((sec, idx) => {
    const isFirst = idx === 0;
    const dur = sectionDuration(sec);
    return {
      uid: newUid("a"),
      orderNo: idx + 1,
      name: isFirst
        ? `${dayTitle ? dayTitle + " - " : ""}Lecture & Concepts`
        : `${dayTitle ? dayTitle + " - " : ""}Lab Assignment & Practice`,
      contributionType: isFirst ? ("LECTURE" as ContributionType) : ("ASSIGNMENT_LAB" as ContributionType),
      durationMinutes: dur > 0 ? dur : 240,
      slotSectionId: sec.id,
      fromTime: sec.startTime,
      toTime: sec.endTime,
    };
  });
}

export function guessContributionType(content?: string | null): ContributionType {
  const lower = (content || "").toLowerCase();
  if (/(exam|quiz|test)/.test(lower)) return "TEST_QUIZ";
  if (/(lab|assignment|practice)/.test(lower)) return "ASSIGNMENT_LAB";
  if (/(ceremony|orientation|admin)/.test(lower)) return "ADMINISTRATION";
  if (/meeting/.test(lower)) return "CLASS_MEETING";
  if (/(mark|grading)/.test(lower)) return "MARK";
  return "LECTURE";
}

/* ------------------------------------------------------------------ */
/* Validation                                                          */
/* ------------------------------------------------------------------ */

export function isActivityInvalid(a: EditableActivity, sectionRequired = true): boolean {
  return (
    !a.name?.trim() ||
    !a.durationMinutes ||
    a.durationMinutes <= 0 ||
    (sectionRequired && !a.slotSectionId)
  );
}

export function countValidationErrors(
  blocks: EditableBlock[],
  getSections: (block: EditableBlock, day: EditableDay) => SlotSectionOption[]
): number {
  let errors = 0;
  for (const b of blocks) {
    for (const d of b.days) {
      if (!d.name?.trim()) errors += 1;
      const sectionRequired = getSections(b, d).length > 0;
      for (const a of d.activities) {
        if (isActivityInvalid(a, sectionRequired)) errors += 1;
      }
    }
  }
  return errors;
}
