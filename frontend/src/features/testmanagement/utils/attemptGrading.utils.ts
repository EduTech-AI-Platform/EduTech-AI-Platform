import type {
  AttemptGradingDTO,
  AttemptGradingItemDTO,
} from "@/features/testmanagement/types/attemptGrading";
import type { AttemptSubmitReason } from "@/features/testmanagement/types/candidateGroup";

export type ItemFilter = "manual" | "all";

export type WordLimitState = "below" | "above" | "within";

export interface ScoreCheck {
  value: number | null;
  error: string | null;
}

const points = (value: number) => value.toFixed(2);

export function needsGrading(item: AttemptGradingItemDTO): boolean {
  return item.status === "PENDING_MANUAL";
}

export function isManual(item: AttemptGradingItemDTO): boolean {
  return item.status === "PENDING_MANUAL" || item.status === "MANUAL_GRADED";
}

export function defaultFilter(grading: AttemptGradingDTO): ItemFilter {
  return grading.items.some(isManual) ? "manual" : "all";
}

export function visibleItems(
  items: AttemptGradingItemDTO[],
  filter: ItemFilter,
): AttemptGradingItemDTO[] {
  return filter === "all" ? items : items.filter(isManual);
}

export function itemKindLabel(item: AttemptGradingItemDTO): string {
  if (item.type === "ESSAY") return "Open-ended";
  if (item.type === "CODING") return "Coding";
  switch (item.quizType) {
    case "MULTIPLE_CHOICE":
      return "Multiple choice";
    case "TRUE_FALSE":
      return "True or false";
    case "SHORT_ANSWER":
      return "Short answer";
    default:
      return "Single choice";
  }
}

export function itemScoreLabel(item: AttemptGradingItemDTO): string {
  if (item.status === "PENDING_MANUAL") {
    return "— / " + points(item.points);
  }
  if (
    (item.status === "AUTO_GRADED" || item.status === "MANUAL_GRADED") &&
    item.awarded != null
  ) {
    return points(item.awarded) + " / " + points(item.points);
  }
  return points(item.points) + (item.points === 1 ? " point" : " points");
}

export function checkScore(text: string, max: number): ScoreCheck {
  const trimmed = text.trim().replace(",", ".");
  if (!trimmed) return { value: null, error: "Enter a score" };
  if (trimmed.startsWith("-")) {
    return { value: null, error: "The score cannot be negative" };
  }
  if (!/^\d+(\.\d+)?$/.test(trimmed)) {
    return { value: null, error: "Enter a number such as 2 or 1.5" };
  }
  if (!/^\d+(\.\d{1,2})?$/.test(trimmed)) {
    return { value: null, error: "Use at most two decimals" };
  }
  const value = Number(trimmed);
  if (value > max) {
    return { value: null, error: "The score cannot be above " + points(max) };
  }
  return { value, error: null };
}

export function wordLimitText(item: AttemptGradingItemDTO): string | null {
  const min = item.minWords ?? null;
  const max = item.maxWords ?? null;
  if (min && max) return "Between " + min + " and " + max + " words";
  if (min) return "At least " + min + " words";
  if (max) return "Up to " + max + " words";
  return null;
}

export function wordLimitState(
  item: AttemptGradingItemDTO,
  words: number,
): WordLimitState {
  if (item.minWords && words < item.minWords) return "below";
  if (item.maxWords && words > item.maxWords) return "above";
  return "within";
}

export function submitReasonLabel(reason?: AttemptSubmitReason | null): string {
  if (reason === "TIMEOUT") return "Submitted when time ran out";
  if (reason === "USER") return "Submitted by the candidate";
  return "Submitted";
}
