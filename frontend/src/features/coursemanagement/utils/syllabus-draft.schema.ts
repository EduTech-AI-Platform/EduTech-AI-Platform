import type { SyllabusDraft } from "@/features/coursemanagement/types/online-course-syllabus-ai.types";
import { z } from "zod";

export const syllabusLessonDraftSchema = z.object({
  title: z.string().trim().min(1, "Lesson title is required").max(255),
  type: z.enum(["VIDEO", "SLIDE", "READING", "QUIZ"]),
  durationMinutes: z
    .number()
    .int("Duration must be a whole number")
    .min(1, "Duration must be at least 1 minute")
    .max(180, "Duration cannot exceed 180 minutes"),
  summary: z.string().optional().default(""),
});

export const syllabusModuleDraftSchema = z.object({
  title: z.string().trim().min(1, "Module title is required").max(255),
  description: z.string().optional().default(""),
  lessons: z
    .array(syllabusLessonDraftSchema)
    .min(1, "Each module must include at least 1 lesson"),
});

export const syllabusDraftSchema = z.object({
  title: z.string().trim().min(1, "Course title is required").max(255),
  subtitle: z.string().max(500).optional().default(""),
  description: z.string().optional().default(""),
  category: z.string().max(100).optional().default("Backend & Cloud"),
  level: z.enum(["BEGINNER", "INTERMEDIATE", "ADVANCED"]),
  estimatedHours: z
    .number()
    .int("Estimated hours must be a whole number")
    .min(1, "Estimated hours must be at least 1")
    .max(500, "Estimated hours cannot exceed 500"),
  skills: z
    .array(z.string().trim().min(1, "Skill cannot be blank").max(100))
    .optional()
    .default([]),
  learningOutcomes: z
    .array(z.string().trim().min(1, "Learning outcome cannot be blank").max(500))
    .optional()
    .default([]),
  modules: z
    .array(syllabusModuleDraftSchema)
    .min(1, "Syllabus must include at least 1 module"),
});

function formatIssuePath(path: PropertyKey[]): string {
  if (path.length === 0) return "syllabus";
  return path.reduce<string>((acc, segment) => {
    if (typeof segment === "number") {
      return `${acc}[${segment}]`;
    }
    const key = String(segment);
    return acc ? `${acc}.${key}` : key;
  }, "");
}

export type ParseSyllabusJsonResult =
  | { success: true; data: SyllabusDraft }
  | { success: false; errorMessage: string };

export function validateSyllabusDraft(value: unknown): ParseSyllabusJsonResult {
  const result = syllabusDraftSchema.safeParse(value);
  if (!result.success) {
    const formattedIssues = result.error.issues
      .slice(0, 5)
      .map((issue) => `${formatIssuePath(issue.path)}: ${issue.message}`);
    const extraCount = result.error.issues.length - formattedIssues.length;
    const suffix =
      extraCount > 0 ? ` (+${extraCount} more validation issue${extraCount > 1 ? "s" : ""})` : "";
    return {
      success: false,
      errorMessage: `${formattedIssues.join("; ")}${suffix}`,
    };
  }

  return {
    success: true,
    data: result.data,
  };
}

export function parseSyllabusJson(raw: string): ParseSyllabusJsonResult {
  const trimmed = raw.trim();
  if (!trimmed) {
    return {
      success: false,
      errorMessage: "JSON cannot be empty.",
    };
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(trimmed);
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Unable to parse JSON.";
    return {
      success: false,
      errorMessage: `Invalid JSON syntax: ${message}`,
    };
  }

  return validateSyllabusDraft(parsed);
}
