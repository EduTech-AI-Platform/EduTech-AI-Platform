import axiosInstance from "@/shared/api/axios";
import type {
  CreateLessonNoteInput,
  LessonNote,
  LessonNoteSort,
  UpdateLessonNoteInput,
} from "@/features/coursemanagement/types/lesson-note.types";

function buildLessonNotesUrl(courseId: string, lessonId: string): string {
  return `/v1/online-courses/${encodeURIComponent(courseId)}/lessons/${encodeURIComponent(lessonId)}/notes`;
}

export const lessonNoteApi = {
  async getLessonNotes(
    courseId: string,
    lessonId: string,
    sort: LessonNoteSort = "timestamp",
  ): Promise<LessonNote[]> {
    const res = await axiosInstance.get<LessonNote[]>(
      buildLessonNotesUrl(courseId, lessonId),
      { params: { sort } },
    );
    return Array.isArray(res.data) ? res.data : [];
  },

  async getCourseNotes(courseId: string): Promise<LessonNote[]> {
    const res = await axiosInstance.get<LessonNote[]>(
      `/v1/online-courses/${encodeURIComponent(courseId)}/notes`,
    );
    return Array.isArray(res.data) ? res.data : [];
  },

  async createNote(
    courseId: string,
    lessonId: string,
    input: CreateLessonNoteInput,
  ): Promise<LessonNote> {
    const payload: CreateLessonNoteInput = {
      timestampSeconds: Math.max(0, Math.floor(input.timestampSeconds)),
      content: input.content.trim(),
    };
    const res = await axiosInstance.post<LessonNote>(
      buildLessonNotesUrl(courseId, lessonId),
      payload,
    );
    return res.data;
  },

  async updateNote(
    courseId: string,
    lessonId: string,
    noteId: string,
    input: UpdateLessonNoteInput,
  ): Promise<LessonNote> {
    const payload: UpdateLessonNoteInput = {
      content: input.content.trim(),
      ...(input.timestampSeconds !== undefined
        ? { timestampSeconds: Math.max(0, Math.floor(input.timestampSeconds)) }
        : {}),
    };
    const res = await axiosInstance.patch<LessonNote>(
      `${buildLessonNotesUrl(courseId, lessonId)}/${encodeURIComponent(noteId)}`,
      payload,
    );
    return res.data;
  },

  async deleteNote(
    courseId: string,
    lessonId: string,
    noteId: string,
  ): Promise<void> {
    await axiosInstance.delete(
      `${buildLessonNotesUrl(courseId, lessonId)}/${encodeURIComponent(noteId)}`,
    );
  },
};
