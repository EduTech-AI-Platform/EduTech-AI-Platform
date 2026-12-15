import type {
  PeopleQuery,
  PeopleSort,
  PersonStatus,
} from "@/features/testmanagement/types/candidateHub";

export const PAGE_SIZE = 25;

export const STATUS_LABEL: Record<PersonStatus | "ALL", string> = {
  ALL: "All",
  NOT_STARTED: "Not started",
  IN_PROGRESS: "In progress",
  SUBMITTED: "Submitted",
};

export const STATUS_ORDER: Array<PersonStatus | "ALL"> = [
  "ALL",
  "NOT_STARTED",
  "IN_PROGRESS",
  "SUBMITTED",
];

export const SORT_LABEL: Record<PeopleSort, string> = {
  RECENT: "Last joined",
  NAME: "Name",
  SUBMITTED: "Last submitted",
  SCORE: "Score (high to low)",
};

export const SORTS: PeopleSort[] = ["RECENT", "NAME", "SUBMITTED", "SCORE"];

export type HubTab = "links" | "candidates";

export function tabOf(value: string | null): HubTab {
  return value === "candidates" ? "candidates" : "links";
}

export function statusOf(value: string | null): PersonStatus | "" {
  return value === "NOT_STARTED" ||
    value === "IN_PROGRESS" ||
    value === "SUBMITTED"
    ? value
    : "";
}

export function sortOf(value: string | null): PeopleSort {
  return SORTS.find((candidate) => candidate === value) ?? "RECENT";
}

export function pageOf(value: string | null): number {
  const parsed = Number(value);
  return Number.isInteger(parsed) && parsed > 0 ? parsed : 0;
}

export function readQuery(params: URLSearchParams): PeopleQuery {
  return {
    q: params.get("q") ?? "",
    linkId: params.get("link") ?? "",
    status: statusOf(params.get("status")),
    sort: sortOf(params.get("sort")),
    needsGrading: params.get("grading") === "1",
    page: pageOf(params.get("page")),
    size: PAGE_SIZE,
  };
}

export function pageCount(total: number, size: number): number {
  return Math.max(1, Math.ceil(total / Math.max(size, 1)));
}

export function rangeText(total: number, page: number, size: number): string {
  if (total === 0) return "No candidates";
  const from = page * size + 1;
  const to = Math.min(total, (page + 1) * size);
  return "Showing " + from + "–" + to + " of " + total;
}

export function percentText(value?: number | null): string {
  if (value == null) return "—";
  return (Number.isInteger(value) ? String(value) : value.toFixed(1)) + "%";
}

export function capacityShare(joined: number, max: number): number {
  if (max <= 0) return 0;
  return Math.min(100, Math.max(0, (joined / max) * 100));
}

export function deliverySummary(
  links: number,
  joined: number,
  inProgress: number,
): string {
  if (links === 0) return "No invite link yet.";
  return (
    links +
    (links === 1 ? " link" : " links") +
    " · " +
    joined +
    (joined === 1 ? " candidate" : " candidates") +
    " · " +
    inProgress +
    " in progress"
  );
}

export function fileNameOf(disposition?: string | null): string {
  const match = /filename\*?=(?:UTF-8'')?"?([^";]+)"?/i.exec(disposition ?? "");
  if (!match) return "candidates.csv";
  try {
    return decodeURIComponent(match[1]);
  } catch {
    return match[1];
  }
}
