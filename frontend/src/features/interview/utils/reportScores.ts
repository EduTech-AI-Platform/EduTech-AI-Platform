import type { CriterionScore } from "../api/interview_http.api";
import type { Rank, RubricCriterionSnapshot } from "../api/interview_http.api";

export function levelFor(criterion: RubricCriterionSnapshot, score: number): string | null {
  return criterion.levels.find(level => score >= level.min && score <= level.max)?.label ?? null;
}

export function scoreProblem(value: string, criterion: RubricCriterionSnapshot): string {
  if (!/^\d+(?:\.\d{1,2})?$/.test(value.trim()) || Number(value) > criterion.maxScore) return `Between 0 and ${criterion.maxScore}`;
  if (criterion.levels.length && levelFor(criterion, Number(value)) === null) return "No rubric level covers this score";
  return "";
}

export const SCORE_BANDS: Record<Rank, string> = {
  Beginner: "0–25",
  Intermediate: "25.01–50",
  Experienced: "50.01–75",
  Proficient: "75.01–100",
};

export type DraftScore = import("../components/ReportCriteriaTable").DraftScore;
export type Filter = "all" | "attention" | "changed";

export function needsGrounds(item: DraftScore, ai?: CriterionScore) {
  return (
    ai?.assistance === "INSUFFICIENT_EVIDENCE" &&
    !!item.score.trim() &&
    Number(item.score) !== ai.score &&
    (!item.rationale.trim() || item.rationale.trim() === ai.rationale.trim())
  );
}

export function changed(item: DraftScore, ai?: CriterionScore) {
  return (item.score.trim() ? Number(item.score) : null) !== ai?.score || item.rationale !== ai?.rationale;
}
