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
import { lessonCommentApi } from "@/features/coursemanagement/api/lesson-comment.api";
import type { LessonComment } from "@/features/coursemanagement/types/lesson-comment.types";

const sampleComment: LessonComment = {
  id: "10",
  lessonId: "55",
  courseId: "3",
  parentCommentId: null,
  authorUserId: 201,
  authorName: "Nguyen Van An",
  authorAvatarUrl: null,
  authorRole: "TRAINEE",
  isMentor: false,
  content: "Can someone clarify event-driven retries?",
  pinned: false,
  edited: false,
  likeCount: 2,
  likedByMe: true,
  canEdit: true,
  canDelete: true,
  canPin: false,
  createdAt: "2026-12-07T10:00:00",
  updatedAt: "2026-12-07T10:00:00",
  replies: [],
};

describe("lessonCommentApi", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("fetches lesson comments with sort query parameter", async () => {
    vi.mocked(axiosInstance.get).mockResolvedValueOnce({
      data: { totalCount: 1, comments: [sampleComment] },
    });

    const res = await lessonCommentApi.getComments("3", "55", "top");
    expect(axiosInstance.get).toHaveBeenCalledWith(
      "/v1/online-courses/3/lessons/55/comments",
      { params: { sort: "top" } },
    );
    expect(res.totalCount).toBe(1);
    expect(res.comments[0].authorName).toBe("Nguyen Van An");
  });

  it("creates root comments and replies via POST", async () => {
    vi.mocked(axiosInstance.post).mockResolvedValueOnce({ data: sampleComment });
    await lessonCommentApi.createComment("3", "55", { content: "  Hello mentor!  " });
    expect(axiosInstance.post).toHaveBeenCalledWith(
      "/v1/online-courses/3/lessons/55/comments",
      { content: "Hello mentor!" },
    );

    vi.mocked(axiosInstance.post).mockResolvedValueOnce({
      data: { ...sampleComment, id: "11", parentCommentId: "10" },
    });
    await lessonCommentApi.createComment("3", "55", {
      content: "Thanks!",
      parentCommentId: 10,
    });
    expect(axiosInstance.post).toHaveBeenCalledWith(
      "/v1/online-courses/3/lessons/55/comments",
      { content: "Thanks!", parentCommentId: 10 },
    );
  });

  it("updates, deletes, likes, and pins a comment", async () => {
    vi.mocked(axiosInstance.patch).mockResolvedValueOnce({
      data: { ...sampleComment, content: "Edited question", edited: true },
    });
    await lessonCommentApi.updateComment("3", "55", "10", { content: " Edited question " });
    expect(axiosInstance.patch).toHaveBeenCalledWith(
      "/v1/online-courses/3/lessons/55/comments/10",
      { content: "Edited question" },
    );

    vi.mocked(axiosInstance.post).mockResolvedValueOnce({
      data: { ...sampleComment, likeCount: 3 },
    });
    await lessonCommentApi.toggleLike("3", "55", "10");
    expect(axiosInstance.post).toHaveBeenCalledWith(
      "/v1/online-courses/3/lessons/55/comments/10/like",
    );

    vi.mocked(axiosInstance.patch).mockResolvedValueOnce({
      data: { ...sampleComment, pinned: true },
    });
    await lessonCommentApi.togglePin("3", "55", "10");
    expect(axiosInstance.patch).toHaveBeenCalledWith(
      "/v1/online-courses/3/lessons/55/comments/10/pin",
    );

    vi.mocked(axiosInstance.delete).mockResolvedValueOnce({ data: undefined });
    await lessonCommentApi.deleteComment("3", "55", "10");
    expect(axiosInstance.delete).toHaveBeenCalledWith(
      "/v1/online-courses/3/lessons/55/comments/10",
    );
  });
});
