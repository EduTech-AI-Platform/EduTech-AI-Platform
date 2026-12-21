import type { AttentionItemDTO } from "@/features/testmanagement/types/candidateAttention";
import type { PeopleSort } from "@/features/testmanagement/types/candidateHub";
import { candidatePaths } from "@/features/testmanagement/utils/candidatePaths";

const MS_PER_MINUTE = 60000;
const MINUTES_PER_HOUR = 60;
const CLOSING_TIME_UNKNOWN_TEXT = "less than a day";
const LINK_NAME_UNKNOWN_TEXT = "A link";
const SORT_BY_NAME: PeopleSort = "NAME";

const CANDIDATES_NEEDING_GRADING_VIEW = {
  tab: "candidates",
  grading: "1",
};
const CANDIDATES_SAME_NAMES_TOGETHER_VIEW = {
  tab: "candidates",
  sort: SORT_BY_NAME,
};

function hubPathWith(
  assessmentId: string,
  view: Record<string, string>,
): string {
  return (
    candidatePaths.hub(assessmentId) +
    "?" +
    new URLSearchParams(view).toString()
  );
}

export function timeLeftText(closesAt: string, nowMs: number): string {
  const minutes = Math.max(
    1,
    Math.round((new Date(closesAt).getTime() - nowMs) / MS_PER_MINUTE),
  );
  if (minutes < MINUTES_PER_HOUR) {
    return minutes + (minutes === 1 ? " minute" : " minutes");
  }
  const hours = Math.round(minutes / MINUTES_PER_HOUR);
  return hours + (hours === 1 ? " hour" : " hours");
}

export function attentionText(item: AttentionItemDTO, nowMs: number): string {
  switch (item.kind) {
    case "CLOSING_SOON":
      return (
        (item.linkName ?? LINK_NAME_UNKNOWN_TEXT) +
        " closes in " +
        (item.closesAt
          ? timeLeftText(item.closesAt, nowMs)
          : CLOSING_TIME_UNKNOWN_TEXT) +
        " and " +
        item.affectedCount +
        (item.affectedCount === 1 ? " candidate is" : " candidates are") +
        " still taking the exam"
      );
    case "TO_GRADE":
      return (
        item.affectedCount +
        (item.affectedCount === 1 ? " attempt waits" : " attempts wait") +
        " for grading"
      );
    case "POSSIBLE_DUPLICATES":
      return (
        item.affectedCount +
        (item.affectedCount === 1 ? " name was" : " names were") +
        " entered more than once"
      );
  }
}

export function attentionPath(item: AttentionItemDTO): string {
  switch (item.kind) {
    case "CLOSING_SOON":
      return item.linkId
        ? candidatePaths.link(item.assessmentId, item.linkId)
        : candidatePaths.hub(item.assessmentId);
    case "TO_GRADE":
      return hubPathWith(item.assessmentId, CANDIDATES_NEEDING_GRADING_VIEW);
    case "POSSIBLE_DUPLICATES":
      return hubPathWith(
        item.assessmentId,
        CANDIDATES_SAME_NAMES_TOGETHER_VIEW,
      );
  }
}

export function attentionItemKey(item: AttentionItemDTO): string {
  return [item.kind, item.assessmentId, item.linkId ?? ""].join("|");
}
