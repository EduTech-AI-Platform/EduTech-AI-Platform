import type { CandidateAssessmentOverviewDTO } from "@/features/testmanagement/types/candidateOverview";

export type OverviewFilter = "all" | "active" | "idle" | "closed";
export type OverviewSort = "activity" | "title" | "people";

export const FILTER_LABEL: Record<OverviewFilter, string> = {
  all: "All",
  active: "Active links",
  idle: "No active link",
  closed: "Closed",
};

export const SORT_LABEL: Record<OverviewSort, string> = {
  activity: "Last activity",
  title: "Name",
  people: "Most people",
};

const QUESTION_LABEL: Array<[string, string]> = [
  ["QUIZ", "quiz"],
  ["ESSAY", "essay"],
  ["CODING", "code"],
];

export function normalizeText(text: string): string {
  return text
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .replace(/đ/gi, "d")
    .toLowerCase()
    .replace(/\s+/g, " ")
    .trim();
}

export function matchesQuery(
  item: CandidateAssessmentOverviewDTO,
  query: string,
): boolean {
  const words = normalizeText(query).split(" ").filter(Boolean);
  if (!words.length) return true;
  const title = normalizeText(item.title);
  return words.every((word) => title.includes(word));
}

export function filterOf(
  item: CandidateAssessmentOverviewDTO,
): Exclude<OverviewFilter, "all"> {
  if (item.status === "CLOSED") return "closed";
  return item.activeLinks > 0 ? "active" : "idle";
}

export function countByFilter(
  items: CandidateAssessmentOverviewDTO[],
): Record<OverviewFilter, number> {
  const counts: Record<OverviewFilter, number> = {
    all: items.length,
    active: 0,
    idle: 0,
    closed: 0,
  };
  for (const item of items) counts[filterOf(item)] += 1;
  return counts;
}

export function filterAssessments(
  items: CandidateAssessmentOverviewDTO[],
  filter: OverviewFilter,
  query: string,
): CandidateAssessmentOverviewDTO[] {
  return items.filter(
    (item) =>
      (filter === "all" || filterOf(item) === filter) &&
      matchesQuery(item, query),
  );
}

export function sortAssessments(
  items: CandidateAssessmentOverviewDTO[],
  sort: OverviewSort,
): CandidateAssessmentOverviewDTO[] {
  const sorted = [...items];
  if (sort === "title") {
    return sorted.sort((a, b) => a.title.localeCompare(b.title));
  }
  if (sort === "people") {
    return sorted.sort(
      (a, b) => b.joined - a.joined || a.title.localeCompare(b.title),
    );
  }
  const time = (item: CandidateAssessmentOverviewDTO) =>
    item.lastActivityAt ? new Date(item.lastActivityAt).getTime() : -1;
  return sorted.sort(
    (a, b) => time(b) - time(a) || a.title.localeCompare(b.title),
  );
}

export function questionSummary(item: CandidateAssessmentOverviewDTO): string {
  if (!item.questionCount) return "No questions yet";
  const parts = QUESTION_LABEL.filter(
    ([type]) => (item.questionsByType[type] ?? 0) > 0,
  ).map(([type, label]) => item.questionsByType[type] + " " + label);
  return parts.join(" · ");
}

export function durationText(minutes?: number | null): string | null {
  if (!minutes) return null;
  if (minutes < 60) return minutes + " min";
  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;
  return rest ? hours + " h " + rest + " min" : hours + " h";
}

export function progressShares(item: CandidateAssessmentOverviewDTO): {
  submitted: number;
  inProgress: number;
} {
  if (item.joined <= 0) return { submitted: 0, inProgress: 0 };
  const share = (count: number) =>
    Math.min(100, Math.max(0, (count / item.joined) * 100));
  return {
    submitted: share(item.submitted),
    inProgress: Math.min(100 - share(item.submitted), share(item.inProgress)),
  };
}

export function relativeTime(
  iso: string | null | undefined,
  nowMs: number,
): string {
  if (!iso) return "No activity yet";
  const then = new Date(iso).getTime();
  if (Number.isNaN(then)) return "No activity yet";
  const minutes = Math.floor((nowMs - then) / 60000);
  if (minutes < 1) return "just now";
  if (minutes < 60) return minutes + " min ago";
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return hours + " h ago";
  const days = Math.floor(hours / 24);
  return days + (days === 1 ? " day ago" : " days ago");
}
