import { getAuthStorageItem } from "@/shared/auth/auth-storage";
import type { ReviewDraft } from "../types/review_scoring";

/**
 * Lưu nháp điểm/nhận xét khi chấm (tự chấm, chấm chéo, giảng viên) vào localStorage của trình duyệt
 * để reload trang hay mất mạng không làm mất phần đang chấm. Nháp gắn với người dùng + phân công
 * và tự hết hạn; server vẫn là nơi lưu kết quả chính thức khi nộp.
 */
const PREFIX = "fams-review-draft:v1";
const MAX_AGE_MS = 14 * 24 * 60 * 60 * 1000;

interface StoredDraft {
  savedAt: number;
  draft: ReviewDraft;
}

function draftKey(assignmentId: string): string | undefined {
  if (!assignmentId) return undefined;
  let owner: string | null = null;
  try {
    owner = getAuthStorageItem("email");
  } catch {
    return undefined;
  }
  return owner ? `${PREFIX}:${owner.toLowerCase()}:${assignmentId}` : undefined;
}

function isDraft(value: unknown): value is ReviewDraft {
  if (!value || typeof value !== "object" || Array.isArray(value)) return false;
  return Object.values(value as Record<string, unknown>).every(criteria =>
    !!criteria && typeof criteria === "object" && !Array.isArray(criteria)
    && Object.values(criteria as Record<string, unknown>).every(item => {
      const entry = item as { score?: unknown; comment?: unknown } | null;
      return !!entry && typeof entry.score === "string" && typeof entry.comment === "string";
    }));
}

export function hasDraftContent(draft: ReviewDraft): boolean {
  return Object.values(draft).some(criteria =>
    Object.values(criteria).some(value => value.score !== "" || value.comment !== ""));
}

export function loadReviewDraft(assignmentId: string, now = Date.now()): ReviewDraft {
  const key = draftKey(assignmentId);
  if (!key) return {};
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return {};
    const stored = JSON.parse(raw) as Partial<StoredDraft>;
    if (typeof stored.savedAt !== "number" || now - stored.savedAt > MAX_AGE_MS || !isDraft(stored.draft)) {
      localStorage.removeItem(key);
      return {};
    }
    return stored.draft;
  } catch {
    return {};
  }
}

export function saveReviewDraft(assignmentId: string, draft: ReviewDraft, now = Date.now()): void {
  const key = draftKey(assignmentId);
  if (!key) return;
  try {
    if (!hasDraftContent(draft)) {
      localStorage.removeItem(key);
      return;
    }
    localStorage.setItem(key, JSON.stringify({ savedAt: now, draft } satisfies StoredDraft));
  } catch {
    // Storage bị chặn hoặc đầy: vẫn chấm bình thường, chỉ không có nháp.
  }
}

export function clearReviewDraft(assignmentId: string): void {
  const key = draftKey(assignmentId);
  if (!key) return;
  try {
    localStorage.removeItem(key);
  } catch {
    // ignore
  }
}
