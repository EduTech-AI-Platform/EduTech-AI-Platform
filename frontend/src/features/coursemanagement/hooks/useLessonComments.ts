import { lessonCommentApi } from "@/features/coursemanagement/api/lesson-comment.api";
import type {
  CreateLessonCommentInput,
  LessonComment,
  LessonCommentRealtimeEvent,
  LessonCommentSort,
  LessonCommentThread,
} from "@/features/coursemanagement/types/lesson-comment.types";
import { useWebSocketNotification } from "@/shared/notification";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect } from "react";

export const lessonCommentKeys = {
  all: ["online-lesson-comments"] as const,
  byLesson: (courseId: string, lessonId: string) =>
    ["online-lesson-comments", courseId, lessonId] as const,
  thread: (courseId: string, lessonId: string, sort: LessonCommentSort) =>
    ["online-lesson-comments", courseId, lessonId, sort] as const,
};

export function buildLessonCommentWsTopic(lessonId: string): string {
  return `/topic/online-course.lesson.${lessonId}.comments`;
}

function containsCommentId(comments: LessonComment[], targetId: string): boolean {
  for (const root of comments) {
    if (root.id === targetId) return true;
    if (root.replies?.some((reply) => reply.id === targetId)) return true;
  }
  return false;
}

export function applyRealtimeEventToThread(
  prev: LessonCommentThread | undefined,
  event: LessonCommentRealtimeEvent,
): LessonCommentThread | undefined {
  if (!prev) return prev;
  const targetId = String(event.commentId);

  switch (event.eventType) {
    case "CREATED": {
      const incoming = event.comment;
      if (!incoming || containsCommentId(prev.comments, incoming.id)) {
        return prev;
      }
      if (!incoming.parentCommentId) {
        const pinnedRoots = prev.comments.filter((c) => c.pinned);
        const unpinnedRoots = prev.comments.filter((c) => !c.pinned);
        return {
          totalCount: prev.totalCount + 1,
          comments: [
            ...pinnedRoots,
            { ...incoming, replies: incoming.replies ?? [] },
            ...unpinnedRoots,
          ],
        };
      }
      let added = false;
      const nextComments = prev.comments.map((root) => {
        if (root.id !== String(incoming.parentCommentId)) return root;
        added = true;
        return {
          ...root,
          replies: [...(root.replies ?? []), { ...incoming, replies: [] }],
        };
      });
      return added
        ? { totalCount: prev.totalCount + 1, comments: nextComments }
        : prev;
    }

    case "UPDATED": {
      const incoming = event.comment;
      if (!incoming) return prev;
      const patchItem = (item: LessonComment): LessonComment =>
        item.id === targetId
          ? {
              ...item,
              content: incoming.content,
              edited: incoming.edited,
              updatedAt: incoming.updatedAt,
            }
          : item;

      return {
        ...prev,
        comments: prev.comments.map((root) => ({
          ...patchItem(root),
          replies: (root.replies ?? []).map(patchItem),
        })),
      };
    }

    case "LIKE_UPDATED": {
      if (event.likeCount == null) return prev;
      const nextCount = event.likeCount;
      const patchLike = (item: LessonComment): LessonComment =>
        item.id === targetId ? { ...item, likeCount: nextCount } : item;

      return {
        ...prev,
        comments: prev.comments.map((root) => ({
          ...patchLike(root),
          replies: (root.replies ?? []).map(patchLike),
        })),
      };
    }

    case "PIN_UPDATED": {
      const nextPinned = Boolean(event.pinned);
      const updated = prev.comments.map((root) => {
        if (root.id === targetId) return { ...root, pinned: nextPinned };
        if (nextPinned && root.pinned) return { ...root, pinned: false };
        return root;
      });
      const pinnedRoots = updated.filter((c) => c.pinned);
      const unpinnedRoots = updated.filter((c) => !c.pinned);
      return {
        ...prev,
        comments: [...pinnedRoots, ...unpinnedRoots],
      };
    }

    case "DELETED": {
      let removedCount = 0;
      const filteredRoots: LessonComment[] = [];
      for (const root of prev.comments) {
        if (root.id === targetId) {
          removedCount += 1 + (root.replies?.length ?? 0);
          continue;
        }
        const beforeLen = root.replies?.length ?? 0;
        const nextReplies = (root.replies ?? []).filter((r) => r.id !== targetId);
        removedCount += beforeLen - nextReplies.length;
        filteredRoots.push(
          nextReplies.length !== beforeLen ? { ...root, replies: nextReplies } : root,
        );
      }
      if (removedCount === 0) return prev;
      return {
        totalCount: Math.max(0, prev.totalCount - removedCount),
        comments: filteredRoots,
      };
    }

    default:
      return prev;
  }
}

export function useLessonCommentsQuery(
  courseId?: string,
  lessonId?: string,
  sort: LessonCommentSort = "newest",
) {
  return useQuery({
    queryKey: lessonCommentKeys.thread(courseId ?? "", lessonId ?? "", sort),
    queryFn: () => lessonCommentApi.getComments(courseId ?? "", lessonId ?? "", sort),
    enabled: Boolean(courseId) && Boolean(lessonId),
  });
}

export function useLessonCommentsRealtime(courseId?: string, lessonId?: string) {
  const { isConnected, subscribeTopic } = useWebSocketNotification();
  const queryClient = useQueryClient();

  useEffect(() => {
    if (!courseId || !lessonId) return;
    const topic = buildLessonCommentWsTopic(lessonId);

    const unsubscribe = subscribeTopic<LessonCommentRealtimeEvent>(topic, (event) => {
      if (!event || String(event.lessonId) !== String(lessonId)) return;

      queryClient.setQueriesData<LessonCommentThread>(
        { queryKey: lessonCommentKeys.byLesson(courseId, lessonId) },
        (old) => applyRealtimeEventToThread(old, event),
      );
      queryClient.invalidateQueries({
        queryKey: lessonCommentKeys.byLesson(courseId, lessonId),
      });
    });

    return unsubscribe;
  }, [courseId, lessonId, queryClient, subscribeTopic]);

  return { isConnected };
}

export function useCreateLessonCommentMutation(courseId: string, lessonId: string) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (input: CreateLessonCommentInput) =>
      lessonCommentApi.createComment(courseId, lessonId, input),
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: lessonCommentKeys.byLesson(courseId, lessonId),
      });
    },
  });
}

export function useUpdateLessonCommentMutation(courseId: string, lessonId: string) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ commentId, content }: { commentId: string; content: string }) =>
      lessonCommentApi.updateComment(courseId, lessonId, commentId, { content }),
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: lessonCommentKeys.byLesson(courseId, lessonId),
      });
    },
  });
}

export function useDeleteLessonCommentMutation(courseId: string, lessonId: string) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (commentId: string) =>
      lessonCommentApi.deleteComment(courseId, lessonId, commentId),
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: lessonCommentKeys.byLesson(courseId, lessonId),
      });
    },
  });
}

export function useToggleLessonCommentLikeMutation(courseId: string, lessonId: string) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (commentId: string) =>
      lessonCommentApi.toggleLike(courseId, lessonId, commentId),
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: lessonCommentKeys.byLesson(courseId, lessonId),
      });
    },
  });
}

export function useToggleLessonCommentPinMutation(courseId: string, lessonId: string) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (commentId: string) =>
      lessonCommentApi.togglePin(courseId, lessonId, commentId),
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: lessonCommentKeys.byLesson(courseId, lessonId),
      });
    },
  });
}
