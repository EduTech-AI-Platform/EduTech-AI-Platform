import type { ScoreBand } from "@/features/testmanagement/types/candidateGroup";

export const BAND_LABEL: Record<ScoreBand, string> = {
  FAIL: "Below pass score",
  BORDERLINE: "Borderline",
  PASS: "Passed",
  HIGH: "High score",
};

export const BAND_PILL: Record<ScoreBand, string> = {
  FAIL: "rounded bg-red-100 px-1.5 py-0.5 text-red-800 dark:bg-red-950 dark:text-red-300",
  BORDERLINE:
    "rounded bg-yellow-100 px-1.5 py-0.5 text-yellow-900 dark:bg-yellow-950 dark:text-yellow-200",
  PASS: "",
  HIGH: "rounded bg-green-100 px-1.5 py-0.5 text-green-800 dark:bg-green-950 dark:text-green-300",
};

export function limitsText(
  pass?: number | null,
  high?: number | null,
): string | null {
  if (pass == null) return null;
  return high == null
    ? "Pass " + pass + "%"
    : "Pass " + pass + "% · High " + high + "%";
}
