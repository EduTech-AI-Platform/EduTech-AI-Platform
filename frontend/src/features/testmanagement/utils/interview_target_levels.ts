export const INTERVIEW_TARGET_LEVELS = [
  { value: "INTERN", label: "Intern" },
  { value: "FRESHER", label: "Fresher" },
  { value: "JUNIOR", label: "Junior" },
  { value: "MIDDLE", label: "Middle" },
  { value: "SENIOR", label: "Senior" },
  { value: "TEAM_LEAD", label: "Team Lead" },
] as const;

export type InterviewTargetLevel = typeof INTERVIEW_TARGET_LEVELS[number]["value"];
export const targetLevelLabel = (value?: InterviewTargetLevel | null) =>
  INTERVIEW_TARGET_LEVELS.find(level => level.value === value)?.label ?? "Not specified";

export const ASSISTANCE_LABELS = {
  INDEPENDENT: "Independent",
  SELF_CORRECTED: "Self-corrected",
  PROMPTED: "After a follow-up",
  HINTED: "With a hint",
  AFTER_EXPLANATION: "After an explanation",
  INSUFFICIENT_EVIDENCE: "Insufficient evidence",
} as const;

export interface CompetenceEvidence {
  demonstratedLevel?: InterviewTargetLevel | null;
  assistance?: keyof typeof ASSISTANCE_LABELS | null;
}
