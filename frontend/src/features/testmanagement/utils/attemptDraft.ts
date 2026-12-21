import type {
  AttemptDTO,
  AttemptQuestionDTO,
} from "@/features/testmanagement/types/attempt";
import {
  isChoiceQuestion,
  type PickedAnswers,
} from "@/features/testmanagement/utils/attempt.utils";
import {
  holdsTypedText,
  typedTextLimit,
} from "@/features/testmanagement/utils/attemptCode";
import { type TextAnswers } from "@/features/testmanagement/utils/attemptText";

export type DraftStatus = "idle" | "saved" | "unavailable";

export interface DraftContent {
  picked: PickedAnswers;
  flagged: string[];
  texts: TextAnswers;
}

export const DRAFT_STATUS_LABEL: Record<DraftStatus, string> = {
  idle: "Your answers stay on this device until you submit",
  saved: "Saved on this device. Submit to send your answers",
  unavailable:
    "This browser cannot keep your answers. Keep this tab open until you submit",
};

export const DRAFT_MAX_AGE_MS = 7 * 24 * 60 * 60 * 1000;

const DRAFT_PREFIX = "exam.attempt.draft.";
const DRAFT_VERSION = 1;

interface StoredDraft {
  v: number;
  attemptId: string;
  picked: PickedAnswers;
  flagged?: unknown;
  texts?: unknown;
  updatedAt: number;
}

const draftKey = (attemptId: string) => DRAFT_PREFIX + attemptId;

export function browserStorage(): Storage | null {
  try {
    return window.localStorage;
  } catch {
    return null;
  }
}

export function cleanAnswers(
  questions: AttemptQuestionDTO[],
  picked: PickedAnswers,
): PickedAnswers {
  const clean: PickedAnswers = {};
  for (const question of questions.filter(isChoiceQuestion)) {
    const known = new Set((question.options ?? []).map((option) => option.id));
    const stored: unknown = picked[question.id];
    const chosen = Array.isArray(stored)
      ? [...new Set(stored)].filter((id) => known.has(id))
      : [];
    const kept =
      question.quizType === "MULTIPLE_CHOICE" ? chosen : chosen.slice(0, 1);
    if (kept.length > 0) clean[question.id] = kept;
  }
  return clean;
}

export function cleanFlags(
  questions: AttemptQuestionDTO[],
  flagged: unknown,
): string[] {
  if (!Array.isArray(flagged)) return [];
  const known = new Set(questions.map((question) => question.id));
  return [...new Set(flagged)].filter((id) => known.has(id));
}

export function cleanTexts(
  questions: AttemptQuestionDTO[],
  texts: unknown,
): TextAnswers {
  if (typeof texts !== "object" || texts === null || Array.isArray(texts)) {
    return {};
  }
  const stored = texts as Record<string, unknown>;
  const clean: TextAnswers = {};
  for (const question of questions.filter(holdsTypedText)) {
    const value = stored[question.id];
    if (typeof value === "string" && value.trim()) {
      clean[question.id] = value.slice(0, typedTextLimit(question));
    }
  }
  return clean;
}

function parseDraft(raw: string | null, attemptId: string): StoredDraft | null {
  if (!raw) return null;
  try {
    const value: unknown = JSON.parse(raw);
    if (typeof value !== "object" || value === null) return null;
    const draft = value as Partial<StoredDraft>;
    const valid =
      draft.v === DRAFT_VERSION &&
      draft.attemptId === attemptId &&
      typeof draft.updatedAt === "number" &&
      typeof draft.picked === "object" &&
      draft.picked !== null;
    return valid ? (draft as StoredDraft) : null;
  } catch {
    return null;
  }
}

export function loadDraft(
  storage: Storage | null,
  attempt: AttemptDTO,
): DraftContent | null {
  if (!storage) return null;
  try {
    const draft = parseDraft(storage.getItem(draftKey(attempt.id)), attempt.id);
    if (!draft) return null;
    return {
      picked: cleanAnswers(attempt.questions, draft.picked),
      flagged: cleanFlags(attempt.questions, draft.flagged),
      texts: cleanTexts(attempt.questions, draft.texts),
    };
  } catch {
    return null;
  }
}

export function saveDraft(
  storage: Storage | null,
  attemptId: string,
  content: DraftContent,
  now: number = Date.now(),
): boolean {
  if (!storage) return false;
  const draft: StoredDraft = {
    v: DRAFT_VERSION,
    attemptId,
    picked: content.picked,
    flagged: content.flagged,
    texts: content.texts,
    updatedAt: now,
  };
  try {
    storage.setItem(draftKey(attemptId), JSON.stringify(draft));
    return true;
  } catch {
    return false;
  }
}

export function clearDraft(
  storage: Storage | null,
  attemptId: string,
): boolean {
  if (!storage) return false;
  try {
    storage.removeItem(draftKey(attemptId));
    return true;
  } catch {
    return false;
  }
}

export function purgeOldDrafts(
  storage: Storage | null,
  keepAttemptId: string,
  now: number = Date.now(),
): void {
  if (!storage) return;
  try {
    const keys: string[] = [];
    for (let index = 0; index < storage.length; index++) {
      const key = storage.key(index);
      if (key?.startsWith(DRAFT_PREFIX)) keys.push(key);
    }
    for (const key of keys) {
      const attemptId = key.slice(DRAFT_PREFIX.length);
      if (attemptId === keepAttemptId) continue;
      const draft = parseDraft(storage.getItem(key), attemptId);
      if (!draft || now - draft.updatedAt > DRAFT_MAX_AGE_MS) {
        storage.removeItem(key);
      }
    }
  } catch {
    return;
  }
}
