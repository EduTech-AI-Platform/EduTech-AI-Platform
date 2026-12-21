import type { AssessmentBankQuestionStats, AssessmentBankScoring } from "../types/assessment";

type ScoringBank = AssessmentBankScoring & { easyCount: number; mediumCount: number; hardCount: number };

const validDecimal = (value: number) => Number.isFinite(value) && /^\d+(\.\d{1,2})?$/.test(String(value));

export function formatScore(value: number | null, decimals = 2): string {
  return value == null ? "—" : new Intl.NumberFormat("en-US", { maximumFractionDigits: decimals }).format(value);
}

export function getBankScoringPreview(bank: ScoringBank, stats?: AssessmentBankQuestionStats) {
  const original = {
    easy: { available: stats?.availableEasyCount, min: stats?.easyMinPoints, max: stats?.easyMaxPoints },
    medium: { available: stats?.availableMediumCount, min: stats?.mediumMinPoints, max: stats?.mediumMaxPoints },
    hard: { available: stats?.availableHardCount, min: stats?.hardMinPoints, max: stats?.hardMaxPoints },
  };
  const groups = (["easy", "medium", "hard"] as const).map((difficulty) => {
    const source = original[difficulty];
    const count = bank[`${difficulty}Count`];
    const defaultPoints = source.min != null && source.min === source.max ? source.min : null;
    const points = bank[`${difficulty}Points`] ?? defaultPoints;
    // Integer hundredths keep decimal score totals exact.
    let rawCents: number | null = null;
    if (Number.isInteger(count) && count >= 0) {
      if (count === 0) rawCents = 0;
      else if (points != null && validDecimal(points) && points >= 0.25 && points <= 100) {
        rawCents = count * Math.round(points * 100);
      }
    }
    return { difficulty, count, points, defaultPoints, ...source, rawCents,
      originalLabel: source.available == null ? "Points unavailable" : formatQuestionPoints(source.available, source.min, source.max) };
  });
  const rawCents = groups.every((group) => group.rawCents != null)
    ? groups.reduce((sum, group) => sum + (group.rawCents ?? 0), 0) : null;
  const weight = bank.weightPercent != null && validDecimal(bank.weightPercent)
    && bank.weightPercent >= 0 && bank.weightPercent <= 100 ? bank.weightPercent : null;
  const canConvert = rawCents != null && rawCents > 0 && weight != null;
  return {
    rawTotal: rawCents == null ? null : rawCents / 100,
    weightedTotal: canConvert ? weight : null,
    groups: groups.map((group) => ({ ...group,
      rawTotal: group.rawCents == null ? null : group.rawCents / 100,
      weightedPerQuestion: canConvert && group.points != null && group.count > 0
        ? Math.round(group.points * 100) / rawCents * weight : null,
      weightedTotal: canConvert && group.rawCents != null ? group.rawCents / rawCents * weight : null,
    })),
  };
}

export function formatQuestionPoints(count: number, min?: number | null, max?: number | null): string {
  if (count === 0) return "No questions";
  if (min == null || max == null) return "Points unavailable";
  if (min !== max) return `${min}–${max} points`;
  return `${min} ${min === 1 ? "point" : "points"}`;
}

export function totalBankWeight(banks: AssessmentBankScoring[]): number {
  return banks.reduce((total, bank) => {
    const weight = bank.weightPercent;
    return total + (weight != null && Number.isFinite(weight) ? Math.round(weight * 100) : 0);
  }, 0) / 100;
}

export function validateBankScoring(banks: AssessmentBankScoring[]): string | null {
  for (const bank of banks) {
    if ([bank.easyPoints, bank.mediumPoints, bank.hardPoints].some((points) => points != null
      && (!validDecimal(points) || points < 0.25 || points > 100))) {
      return "Points must be 0.25 to 100 with at most two decimal places, or blank to keep question points.";
    }
    if (bank.weightPercent == null || !validDecimal(bank.weightPercent)
      || bank.weightPercent < 0 || bank.weightPercent > 100) {
      return "Enter a weight from 0 to 100 for every bank, with up to two decimal places.";
    }
  }
  return totalBankWeight(banks) === 100 ? null : "Question bank weights must total exactly 100%.";
}
