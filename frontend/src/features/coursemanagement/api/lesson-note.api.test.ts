import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/shared/api/axios", () => ({
  default: {
    get: vi.fn(),
    post: vi.fn(),
    patch: vi.fn(),
    delete: vi.fn(),
  },
}));

import axiosInstance from "@/shared/api/axios";
import { lessonNoteApi } from "@/features/coursemanagement/api/lesson-note.api";
import {
  formatVideoTimestamp,
  parseVideoTimestamp,
  type LessonNote,
} from "@/features/coursemanagement/types/lesson-note.types";

const sampleNote: LessonNote = {
  id: "12",
  courseId: "1",
  lessonId: "10",
  lessonTitle: "Spring Security Deep Dive",
  timestampSeconds: 540,
  formattedTimestamp: "09:00",
  content: "Remember how OncePerRequestFilter works",
  createdAt: "2026-12-07T08:00:00Z",
  updatedAt: "2026-12-07T08:00:00Z",
};

describe("lessonNoteApi", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("fetches lesson notes with sort parameter", async () => {
    vi.mocked(axiosInstance.get).mockResolvedValueOnce({ data: [sampleNote] });

    const notes = await lessonNoteApi.getLessonNotes("1", "10", "newest");

    expect(axiosInstance.get).toHaveBeenCalledWith(
      "/v1/online-courses/1/lessons/10/notes",
      { params: { sort: "newest" } },
    );
    expect(notes).toEqual([sampleNote]);
  });

  it("fetches course-level notes", async () => {
    vi.mocked(axiosInstance.get).mockResolvedValueOnce({ data: [sampleNote] });

    const notes = await lessonNoteApi.getCourseNotes("1");

    expect(axiosInstance.get).toHaveBeenCalledWith("/v1/online-courses/1/notes");
    expect(notes).toEqual([sampleNote]);
  });

  it("creates a note with trimmed content and integer timestampSeconds", async () => {
    vi.mocked(axiosInstance.post).mockResolvedValueOnce({ data: sampleNote });

    const created = await lessonNoteApi.createNote("1", "10", {
      timestampSeconds: 540.8,
      content: "  Remember how OncePerRequestFilter works  ",
    });

    expect(axiosInstance.post).toHaveBeenCalledWith(
      "/v1/online-courses/1/lessons/10/notes",
      {
        timestampSeconds: 540,
        content: "Remember how OncePerRequestFilter works",
      },
    );
    expect(created).toEqual(sampleNote);
  });

  it("updates a note with content and optional timestampSeconds", async () => {
    vi.mocked(axiosInstance.patch).mockResolvedValueOnce({
      data: { ...sampleNote, timestampSeconds: 600, formattedTimestamp: "10:00" },
    });

    await lessonNoteApi.updateNote("1", "10", "12", {
      timestampSeconds: 600,
      content: "  Updated takeaway  ",
    });

    expect(axiosInstance.patch).toHaveBeenCalledWith(
      "/v1/online-courses/1/lessons/10/notes/12",
      {
        timestampSeconds: 600,
        content: "Updated takeaway",
      },
    );
  });

  it("deletes a note", async () => {
    vi.mocked(axiosInstance.delete).mockResolvedValueOnce({ data: undefined });

    await lessonNoteApi.deleteNote("1", "10", "12");

    expect(axiosInstance.delete).toHaveBeenCalledWith(
      "/v1/online-courses/1/lessons/10/notes/12",
    );
  });

  it("formats and parses video timestamps accurately", () => {
    expect(formatVideoTimestamp(0)).toBe("00:00");
    expect(formatVideoTimestamp(540)).toBe("09:00");
    expect(formatVideoTimestamp(3665)).toBe("1:01:05");
    expect(parseVideoTimestamp("09:00")).toBe(540);
    expect(parseVideoTimestamp("1:01:05")).toBe(3665);
    expect(parseVideoTimestamp("invalid")).toBeNull();
  });
});
