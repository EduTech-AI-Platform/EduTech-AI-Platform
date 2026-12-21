import type { KnowledgeCitation } from "@/features/coursemanagement/types/knowledge-base.types";
import type {
  ApplySyllabusMode,
  SyllabusChatMessage,
  SyllabusDraft,
} from "@/features/coursemanagement/types/online-course-syllabus-ai.types";

const STORAGE_PREFIX = "edutech:ai-syllabus-session:v1:";

export interface PersistedSyllabusSession {
  version: 1;
  messages: SyllabusChatMessage[];
  draft: SyllabusDraft | null;
  lastValidDraft: SyllabusDraft | null;
  rawJson: string;
  warnings: string[];
  promptInput: string;
  failedPrompt: string | null;
  applyMode: ApplySyllabusMode;
  updateCourseMetadata: boolean;
  selectedDocumentIds?: string[];
  citations?: KnowledgeCitation[];
  savedAt: string;
}

export type PersistedSyllabusSessionData = Omit<
  PersistedSyllabusSession,
  "version" | "savedAt"
>;

export function getSyllabusSessionStorageKey(courseId?: string): string {
  return `${STORAGE_PREFIX}${courseId ?? "__new__"}`;
}

export function hasPersistedSyllabusContent(
  data: PersistedSyllabusSessionData,
): boolean {
  return (
    data.messages.length > 0 ||
    data.draft !== null ||
    data.rawJson.trim().length > 0 ||
    data.promptInput.trim().length > 0 ||
    Boolean(data.failedPrompt && data.failedPrompt.trim().length > 0)
  );
}

export function loadSyllabusSession(
  courseId?: string,
): PersistedSyllabusSession | null {
  if (typeof window === "undefined" || !window.localStorage) {
    return null;
  }

  try {
    const raw = window.localStorage.getItem(
      getSyllabusSessionStorageKey(courseId),
    );
    if (!raw) return null;

    const parsed = JSON.parse(raw) as Partial<PersistedSyllabusSession>;
    if (!parsed || parsed.version !== 1) return null;

    const messages = Array.isArray(parsed.messages)
      ? parsed.messages.filter(
          (m): m is SyllabusChatMessage =>
            Boolean(m) &&
            (m.role === "user" || m.role === "assistant") &&
            typeof m.content === "string",
        )
      : [];

    const session: PersistedSyllabusSession = {
      version: 1,
      messages,
      draft:
        parsed.draft && typeof parsed.draft === "object" ? parsed.draft : null,
      lastValidDraft:
        parsed.lastValidDraft && typeof parsed.lastValidDraft === "object"
          ? parsed.lastValidDraft
          : null,
      rawJson: typeof parsed.rawJson === "string" ? parsed.rawJson : "",
      warnings: Array.isArray(parsed.warnings)
        ? parsed.warnings.filter((w): w is string => typeof w === "string")
        : [],
      promptInput:
        typeof parsed.promptInput === "string" ? parsed.promptInput : "",
      failedPrompt:
        typeof parsed.failedPrompt === "string" ? parsed.failedPrompt : null,
      applyMode: parsed.applyMode === "REPLACE" ? "REPLACE" : "APPEND",
      updateCourseMetadata: Boolean(parsed.updateCourseMetadata),
      selectedDocumentIds: Array.isArray(parsed.selectedDocumentIds)
        ? parsed.selectedDocumentIds.filter((id): id is string => typeof id === "string")
        : [],
      citations: Array.isArray(parsed.citations) ? parsed.citations : [],
      savedAt:
        typeof parsed.savedAt === "string"
          ? parsed.savedAt
          : new Date().toISOString(),
    };

    return hasPersistedSyllabusContent(session) ? session : null;
  } catch {
    return null;
  }
}

export function saveSyllabusSession(
  courseId: string | undefined,
  data: PersistedSyllabusSessionData,
): string | null {
  if (typeof window === "undefined" || !window.localStorage) {
    return null;
  }

  const key = getSyllabusSessionStorageKey(courseId);
  if (!hasPersistedSyllabusContent(data)) {
    try {
      window.localStorage.removeItem(key);
    } catch {
      // Ignore storage access errors
    }
    return null;
  }

  const savedAt = new Date().toISOString();
  const payload: PersistedSyllabusSession = {
    version: 1,
    ...data,
    savedAt,
  };

  try {
    window.localStorage.setItem(key, JSON.stringify(payload));
    return savedAt;
  } catch {
    return null;
  }
}

export function clearSyllabusSession(courseId?: string): void {
  if (typeof window === "undefined" || !window.localStorage) {
    return;
  }

  try {
    window.localStorage.removeItem(getSyllabusSessionStorageKey(courseId));
  } catch {
    // Ignore storage access errors
  }
}
