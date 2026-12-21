import type { KnowledgeCitation } from "@/features/coursemanagement/types/knowledge-base.types";
import type {
  CourseLevel,
  LessonType,
} from "@/features/coursemanagement/types/online-course.types";

export type AiKeySource = "DATABASE" | "ENV" | "NONE";

export interface AiKeySummary {
  id: number;
  label: string | null;
  maskedKey: string;
  model: string;
  active: boolean;
  updatedAt: string | null;
}

export interface AiSettingsStatus {
  configured: boolean;
  source: AiKeySource;
  maskedKey: string | null;
  model: string;
  updatedAt: string | null;
  keys?: AiKeySummary[];
  addedCount?: number | null;
  skippedCount?: number | null;
}

export interface UpdateAiSettingsInput {
  apiKey: string;
  model?: string;
  label?: string;
}

export interface SyllabusLessonDraft {
  title: string;
  type: LessonType;
  durationMinutes: number;
  summary: string;
}

export interface SyllabusModuleDraft {
  title: string;
  description: string;
  lessons: SyllabusLessonDraft[];
}

export interface SyllabusDraft {
  title: string;
  subtitle: string;
  description: string;
  category: string;
  level: CourseLevel;
  estimatedHours: number;
  skills: string[];
  learningOutcomes: string[];
  modules: SyllabusModuleDraft[];
}

export interface SyllabusChatMessage {
  role: "user" | "assistant";
  content: string;
}

export interface GenerateSyllabusRequest {
  prompt: string;
  targetCourseId?: string;
  currentDraft?: SyllabusDraft;
  history?: SyllabusChatMessage[];
  knowledgeDocumentIds?: string[];
}

export interface GenerateSyllabusResponse {
  assistantMessage: string;
  syllabus: SyllabusDraft;
  warnings: string[];
  citations?: KnowledgeCitation[];
}

export type ApplySyllabusMode = "APPEND" | "REPLACE";

export interface ApplySyllabusNewCourseRequest {
  syllabus: SyllabusDraft;
  thumbnailGradient?: string;
  instructorName?: string;
  instructorTitle?: string;
  knowledgeDocumentIds?: string[];
}

export interface SyllabusCourseMetadata {
  title: string;
  subtitle: string;
  description: string;
  category: string;
  level: CourseLevel;
  estimatedHours: number;
  skills: string[];
  learningOutcomes: string[];
}

export interface ApplySyllabusExistingCourseRequest {
  mode: ApplySyllabusMode;
  modules: SyllabusModuleDraft[];
  updateCourseMetadata?: boolean;
  courseMetadata?: SyllabusCourseMetadata;
  knowledgeDocumentIds?: string[];
}
