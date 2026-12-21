export type LessonNoteSort = "timestamp" | "newest";

export interface LessonNote {
  id: string;
  courseId: string;
  lessonId: string;
  lessonTitle: string;
  timestampSeconds: number;
  formattedTimestamp: string;
  content: string;
  createdAt: string;
  updatedAt: string;
}

export interface CreateLessonNoteInput {
  timestampSeconds: number;
  content: string;
}

export interface UpdateLessonNoteInput {
  timestampSeconds?: number;
  content: string;
}

export function formatVideoTimestamp(totalSeconds: number): string {
  const safe = Math.max(0, Math.floor(Number.isFinite(totalSeconds) ? totalSeconds : 0));
  const hours = Math.floor(safe / 3600);
  const minutes = Math.floor((safe % 3600) / 60);
  const seconds = safe % 60;

  if (hours > 0) {
    return `${hours}:${String(minutes).padStart(2, "0")}:${String(seconds).padStart(2, "0")}`;
  }
  return `${String(minutes).padStart(2, "0")}:${String(seconds).padStart(2, "0")}`;
}

export function parseVideoTimestamp(raw: string | null | undefined): number | null {
  if (!raw) return null;
  const trimmed = raw.trim();
  if (!trimmed) return null;

  const parts = trimmed.split(":").map((part) => Number(part));
  if (parts.some((n) => !Number.isInteger(n) || n < 0)) {
    return null;
  }

  if (parts.length === 2) {
    const [minutes, seconds] = parts;
    if (seconds >= 60) return null;
    return minutes * 60 + seconds;
  }

  if (parts.length === 3) {
    const [hours, minutes, seconds] = parts;
    if (minutes >= 60 || seconds >= 60) return null;
    return hours * 3600 + minutes * 60 + seconds;
  }

  return null;
}
