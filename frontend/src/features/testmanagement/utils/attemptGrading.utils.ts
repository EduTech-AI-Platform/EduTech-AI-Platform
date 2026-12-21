import type {
  AttemptGradingDTO,
  AttemptGradingItemDTO,
  BankScoreDTO,
  ReleaseAllDTO,
  CodeReviewDTO,
  CodeReviewTestDTO,
  CodeTestStatus,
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

export function canRelease(grading: AttemptGradingDTO): boolean {
  return grading.scoreStatus === "DRAFT" || grading.scoreStatus === "REVIEWED";
}

export function releaseAllMessage(result: ReleaseAllDTO): string {
  const parts = [result.released + (result.released === 1 ? " result" : " results") + " released"];
  if (result.waitingForManualGrading > 0) {
    parts.push(result.waitingForManualGrading + " still waiting for manual grading");
  }
  if (result.notGradedYet > 0) {
    parts.push(result.notGradedYet + " not graded yet");
  }
  return parts.join(", ");
}

export function bankScoreLabel(bank: BankScoreDTO): string {
  return points(bank.earned) + " / " + points(bank.max);
}

export function ungradedNote(bank: BankScoreDTO): string {
  return (
    bank.ungradedCount +
    (bank.ungradedCount === 1 ? " question" : " questions") +
    " not graded yet"
  );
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

const CODE_TEST_STATUS_LABELS: Record<CodeTestStatus, string> = {
  PASSED: "Passed",
  WRONG_ANSWER: "Wrong answer",
  TIME_LIMIT_EXCEEDED: "Time limit exceeded",
  MEMORY_LIMIT_EXCEEDED: "Memory limit exceeded",
  OUTPUT_LIMIT_EXCEEDED: "Output limit exceeded",
  RUNTIME_ERROR: "Runtime error",
  UNKNOWN: "Unknown result",
};

const CODE_LANGUAGE_LABELS: Record<string, string> = {
  JAVA: "Java",
  CPP: "C++",
  PYTHON: "Python",
};

export function codeTestStatusLabel(status: CodeTestStatus): string {
  return CODE_TEST_STATUS_LABELS[status] ?? CODE_TEST_STATUS_LABELS.UNKNOWN;
}

export function codeLanguageLabel(language?: string | null): string | null {
  return language ? (CODE_LANGUAGE_LABELS[language] ?? language) : null;
}

export function codeTestName(test: CodeReviewTestDTO, index: number): string {
  if (test.kind === "SAMPLE") return "Sample " + test.position;
  if (test.kind === "HIDDEN") return "Hidden " + test.position;
  return "Test " + (index + 1);
}

export function codeTestPointsLabel(test: CodeReviewTestDTO): string {
  return points(test.earned) + " / " + points(test.worth);
}

export function passedTestCount(review: CodeReviewDTO): number {
  return review.tests.filter((test) => test.verdict === "PASSED").length;
}

export function codeRunSummary(review: CodeReviewDTO): string {
  const total = review.tests.length;
  return (
    "Passed " +
    passedTestCount(review) +
    " of " +
    total +
    (total === 1 ? " test" : " tests")
  );
}

export function codeNotice(item: AttemptGradingItemDTO): string | null {
  const answered = (item.answerText ?? "").trim().length > 0;
  if (!answered) return "No code was submitted.";
  const review = item.code;
  if (!review) return "Run details are not available for this answer.";
  if (review.state === "NOT_RUN") {
    return isManual(item)
      ? "This answer was not run automatically, so a person grades it."
      : "This answer was not run automatically.";
  }
  if (review.state === "COMPLETED" && review.tests.length === 0) {
    return "No test results were recorded.";
  }
  return null;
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
