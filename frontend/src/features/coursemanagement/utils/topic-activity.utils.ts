import type {
  TopicActivityDetailsData,
  TopicOutlineChapter,
  TopicTimeAllocationItem,
} from "../types/topic-activity.types";

const DELIVERY_TYPE_COLORS: Record<string, string> = {
  ASSIGNMENT_LAB: "#586cc2",
  CONCEPT_LECTURE: "#97d566",
  EXAM: "#f8d266",
};

const DELIVERY_TYPE_ORDER: Record<string, number> = {
  ASSIGNMENT_LAB: 0,
  CONCEPT_LECTURE: 1,
  EXAM: 2,
};

const FALLBACK_COLORS = ["#49a9a0", "#b07cc6", "#ed9960", "#7895b2"];

export function buildTopicActivityDetails(
  chapters: TopicOutlineChapter[],
): TopicActivityDetailsData {
  const allocationByType = new Map<number, TopicTimeAllocationItem>();
  let totalSessions = 0;
  let totalDurationMinutes = 0;

  for (const chapter of chapters) {
    totalSessions += chapter.sessions.length;

    for (const session of chapter.sessions) {
      for (const activity of session.activities) {
        totalDurationMinutes += activity.durationMinutes;
        const item = allocationByType.get(activity.deliveryTypeId);

        if (item) {
          item.durationMinutes += activity.durationMinutes;
        } else {
          allocationByType.set(activity.deliveryTypeId, {
            deliveryTypeId: activity.deliveryTypeId,
            deliveryTypeCode: activity.deliveryTypeCode,
            deliveryTypeName: activity.deliveryTypeName,
            durationMinutes: activity.durationMinutes,
          });
        }
      }
    }
  }

  const allocation = [...allocationByType.values()].sort((left, right) => {
    const order =
      (DELIVERY_TYPE_ORDER[left.deliveryTypeCode] ?? 3) -
      (DELIVERY_TYPE_ORDER[right.deliveryTypeCode] ?? 3);

    return (
      order ||
      left.deliveryTypeCode.localeCompare(right.deliveryTypeCode) ||
      left.deliveryTypeId - right.deliveryTypeId
    );
  });

  return { chapters, totalSessions, totalDurationMinutes, allocation };
}

export function formatDuration(minutes: number): string {
  const hours = Math.floor(minutes / 60);
  const remainingMinutes = minutes % 60;

  if (hours === 0) return `${remainingMinutes}m`;
  if (remainingMinutes === 0) return `${hours}h`;
  return `${hours}h ${remainingMinutes}m`;
}

export function getDeliveryTypeColor(code: string): string {
  if (Object.hasOwn(DELIVERY_TYPE_COLORS, code)) {
    return DELIVERY_TYPE_COLORS[code];
  }

  let hash = 0;
  for (const character of code) {
    hash = (hash * 31 + character.charCodeAt(0)) >>> 0;
  }

  return FALLBACK_COLORS[hash % FALLBACK_COLORS.length];
}
