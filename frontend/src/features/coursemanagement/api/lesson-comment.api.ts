import axiosInstance from "@/shared/api/axios";
import type {
  CreateLessonCommentInput,
  LessonComment,
  LessonCommentSort,
  LessonCommentThread,
  UpdateLessonCommentInput,
} from "@/features/coursemanagement/types/lesson-comment.types";

function buildBaseUrl(courseId: string, lessonId: string): string {
  return `/v1/online-courses/${encodeURIComponent(courseId)}/lessons/${encodeURIComponent(lessonId)}/comments`;
}

export const lessonCommentApi = {
  async getComments(
    courseId: string,
    lessonId: string,
    sort: LessonCommentSort = "newest",
  ): Promise<LessonCommentThread> {
    const res = await axiosInstance.get<LessonCommentThread>(
      buildBaseUrl(courseId, lessonId),
      { params: { sort } },
    );
    return res.data;
  },

  async createComment(
    courseId: string,
    lessonId: string,
    input: CreateLessonCommentInput,
  ): Promise<LessonComment> {
    const payload: CreateLessonCommentInput = {
      content: input.content.trim(),
      ...(input.parentCommentId != null ? { parentCommentId: input.parentCommentId } : {}),
    };
    const res = await axiosInstance.post<LessonComment>(
      buildBaseUrl(courseId, lessonId),
      payload,
    );
    return res.data;
  },

  async updateComment(
    courseId: string,
    lessonId: string,
    commentId: string,
    input: UpdateLessonCommentInput,
  ): Promise<LessonComment> {
    const res = await axiosInstance.patch<LessonComment>(
      `${buildBaseUrl(courseId, lessonId)}/${encodeURIComponent(commentId)}`,
      { content: input.content.trim() },
    );
    return res.data;
  },

  async deleteComment(
    courseId: string,
    lessonId: string,
    commentId: string,
  ): Promise<void> {
    await axiosInstance.delete(
      `${buildBaseUrl(courseId, lessonId)}/${encodeURIComponent(commentId)}`,
    );
  },

  async toggleLike(
    courseId: string,
    lessonId: string,
    commentId: string,
  ): Promise<LessonComment> {
    const res = await axiosInstance.post<LessonComment>(
      `${buildBaseUrl(courseId, lessonId)}/${encodeURIComponent(commentId)}/like`,
    );
    return res.data;
  },

  async togglePin(
    courseId: string,
    lessonId: string,
    commentId: string,
  ): Promise<LessonComment> {
    const res = await axiosInstance.patch<LessonComment>(
      `${buildBaseUrl(courseId, lessonId)}/${encodeURIComponent(commentId)}/pin`,
    );
    return res.data;
  },
};
