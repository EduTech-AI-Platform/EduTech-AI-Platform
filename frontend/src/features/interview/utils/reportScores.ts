import type { RubricCriterionSnapshot } from "../api/interview_http.api";

export function levelFor(criterion: RubricCriterionSnapshot, score: number): string | null {
  return criterion.levels.find(level => score >= level.min && score <= level.max)?.label ?? null;
}

export function scoreProblem(value: string, criterion: RubricCriterionSnapshot): string {
  if (!/^\d+(?:\.\d{1,2})?$/.test(value.trim()) || Number(value) > criterion.maxScore) return `Between 0 and ${criterion.maxScore}`;
  if (criterion.levels.length && levelFor(criterion, Number(value)) === null) return "No rubric level covers this score";
  return "";
}
