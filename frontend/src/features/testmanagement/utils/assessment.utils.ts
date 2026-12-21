import axios from "axios";

export const MIN_ASSESSMENT_DURATION_MINUTES = 1;
export const MAX_ASSESSMENT_DURATION_MINUTES = 1440;
export const DURATION_RANGE_MESSAGE =
  "Duration must be between " + MIN_ASSESSMENT_DURATION_MINUTES + " and " + MAX_ASSESSMENT_DURATION_MINUTES + " minutes.";

export function isValidDuration(minutes: number): boolean {
  return (
    Number.isInteger(minutes) &&
    minutes >= MIN_ASSESSMENT_DURATION_MINUTES &&
    minutes <= MAX_ASSESSMENT_DURATION_MINUTES
  );
}

const assessmentFieldLabels: Record<string, string> = {
  title: "Title",
  description: "Description",
  categoryId: "Category",
  type: "Assessment type",
  durationMinutes: "Duration",
  questionCount: "Total questions",
  easyCount: "Easy questions",
  mediumCount: "Medium questions",
  hardCount: "Hard questions",
  difficultyCount: "Difficulty distribution",
  banks: "Question banks",
  departmentId: "Tenant ID",
};

const formatAssessmentField = (field: string, fieldLabels: Record<string, string>): string => {
  const bankField = /^banks\[(\d+)]\.(bankId|questionCount)$/.exec(field);
  if (bankField) {
    const bankNumber = Number(bankField[1]) + 1;
    const fieldLabel = bankField[2] === "bankId" ? "ID" : "question count";
    return `Question bank ${bankNumber} · ${fieldLabel}`;
  }

  return fieldLabels[field] ?? assessmentFieldLabels[field] ?? field;
};

const GENERIC_DATA_CONFLICT = "Data conflicts with an existing or referenced record";
const DATA_CONFLICT_GUIDANCE =
  "This data conflicts with a related record or has changed. Reload the page, review related links and statuses, then try again.";

const assessmentTypeLabels: Record<string, string> = {
  QUIZ: "Quiz",
  ESSAY: "Essay",
  FILE_UPLOAD: "File upload",
  URL: "URL",
  CODING: "Coding",
  MIXED: "Mixed",
};

const assessmentDifficultyLabels: Record<string, string> = {
  EASY: "Easy",
  MEDIUM: "Medium",
  HARD: "Hard",
};

export function getAssessmentTypeLabel(type?: string | null): string {
  return type ? assessmentTypeLabels[type] ?? type : "—";
}

export function getAssessmentDifficultyLabel(difficulty?: string | null): string {
  return difficulty ? assessmentDifficultyLabels[difficulty] ?? difficulty : "—";
}

export function formatAssessmentDate(value?: string | null): string {
  if (!value) return "—";
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? "—" : date.toLocaleString("en-GB");
}

export function getAssessmentErrorMessage(
  error: unknown,
  fallback: string,
  fieldLabels: Record<string, string> = {},
): string {
  if (axios.isAxiosError(error)) {
    const response = error.response;
    const data = response?.data as { message?: string; errors?: Record<string, string[]> } | undefined;

    if (data?.errors) {
      const validationMessages = Object.entries(data.errors).flatMap(([field, messages]) =>
        (Array.isArray(messages) ? messages : [])
          .filter((message) => Boolean(message?.trim()))
          .map((message) => `${formatAssessmentField(field, fieldLabels)}: ${message}`),
      );
      if (validationMessages.length > 0) return validationMessages.join(" · ");
    }

    if (response?.status === 409 && data?.message === GENERIC_DATA_CONFLICT) {
      return DATA_CONFLICT_GUIDANCE;
    }
    if (response?.status === 409 && !data?.message) return DATA_CONFLICT_GUIDANCE;
    if (data?.message) return data.message;
  }
  return error instanceof Error && error.message ? error.message : fallback;
}

export function toDateTimeInput(value?: string | null): string {
  if (!value) return "";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  return new Date(date.getTime() - date.getTimezoneOffset() * 60_000).toISOString().slice(0, 16);
}

export function fromDateTimeInput(value: string): string | null {
  return value ? new Date(value).toISOString() : null;
}
