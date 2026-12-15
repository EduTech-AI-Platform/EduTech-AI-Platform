import { LessonCommentComposer } from "@/features/coursemanagement/components/lesson-comment/LessonCommentComposer";
import { LessonCommentItem } from "@/features/coursemanagement/components/lesson-comment/LessonCommentItem";
import {
  useCreateLessonCommentMutation,
  useDeleteLessonCommentMutation,
  useLessonCommentsQuery,
  useLessonCommentsRealtime,
  useToggleLessonCommentLikeMutation,
  useToggleLessonCommentPinMutation,
  useUpdateLessonCommentMutation,
} from "@/features/coursemanagement/hooks/useLessonComments";
import type { LessonCommentSort } from "@/features/coursemanagement/types/lesson-comment.types";
import { Badge } from "@/shared/components/ui/badge";
import { Button } from "@/shared/components/ui/button";
import { Card, CardContent, CardHeader } from "@/shared/components/ui/card";
import { Skeleton } from "@/shared/components/ui/skeleton";
import { ArrowDownWideNarrow, MessageSquare, RefreshCw } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";

interface LessonCommentSectionProps {
  courseId: string;
  lessonId: string;
}

export function LessonCommentSection({ courseId, lessonId }: LessonCommentSectionProps) {
  const [sort, setSort] = useState<LessonCommentSort>("newest");

  const { data: thread, isLoading, isError, refetch } = useLessonCommentsQuery(
    courseId,
    lessonId,
    sort,
  );
  const { isConnected } = useLessonCommentsRealtime(courseId, lessonId);

  const createMutation = useCreateLessonCommentMutation(courseId, lessonId);
  const updateMutation = useUpdateLessonCommentMutation(courseId, lessonId);
  const deleteMutation = useDeleteLessonCommentMutation(courseId, lessonId);
  const likeMutation = useToggleLessonCommentLikeMutation(courseId, lessonId);
  const pinMutation = useToggleLessonCommentPinMutation(courseId, lessonId);

  const comments = thread?.comments ?? [];
  const totalCount = thread?.totalCount ?? 0;

  const handleCreateRootComment = async (content: string) => {
    try {
      await createMutation.mutateAsync({ content });
    } catch {
      toast.error("Could not post comment.");
      throw new Error("Failed to create comment");
    }
  };

  const handleCreateReply = async (parentCommentId: number, content: string) => {
    try {
      await createMutation.mutateAsync({ content, parentCommentId });
    } catch {
      toast.error("Could not post reply.");
      throw new Error("Failed to create reply");
    }
  };

  const handleUpdateComment = async (commentId: string, content: string) => {
    try {
      await updateMutation.mutateAsync({ commentId, content });
      toast.success("Comment updated");
    } catch {
      toast.error("Could not update comment.");
      throw new Error("Failed to update comment");
    }
  };

  const handleDeleteComment = async (commentId: string) => {
    try {
      await deleteMutation.mutateAsync(commentId);
      toast.success("Comment deleted");
    } catch {
      toast.error("Could not delete comment.");
      throw new Error("Failed to delete comment");
    }
  };

  const handleToggleLike = async (commentId: string) => {
    try {
      await likeMutation.mutateAsync(commentId);
    } catch {
      toast.error("Could not update like.");
    }
  };

  const handleTogglePin = async (commentId: string) => {
    try {
      const updated = await pinMutation.mutateAsync(commentId);
      toast.success(updated.pinned ? "Comment pinned to top" : "Comment unpinned");
    } catch {
      toast.error("Could not update pin status.");
    }
  };

  return (
    <Card className="rounded-xl border shadow-none">
      <CardHeader className="flex flex-col gap-3 border-b pb-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-wrap items-center gap-2.5">
          <MessageSquare className="h-5 w-5 text-primary" />
          <h2 className="text-base font-bold text-foreground sm:text-lg">
            {totalCount} {totalCount === 1 ? "Comment" : "Comments"}
          </h2>
          {isConnected ? (
            <Badge
              variant="outline"
              className="gap-1.5 border-emerald-300 bg-emerald-50 text-[11px] font-medium text-emerald-700"
            >
              <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
              Live
            </Badge>
          ) : null}
        </div>

        <div className="flex items-center gap-2">
          <ArrowDownWideNarrow className="h-4 w-4 text-muted-foreground" />
          <div className="inline-flex rounded-lg border bg-muted/40 p-0.5">
            <Button
              type="button"
              size="sm"
              variant={sort === "newest" ? "secondary" : "ghost"}
              className="h-7 px-2.5 text-xs"
              onClick={() => setSort("newest")}
            >
              Newest first
            </Button>
            <Button
              type="button"
              size="sm"
              variant={sort === "top" ? "secondary" : "ghost"}
              className="h-7 px-2.5 text-xs"
              onClick={() => setSort("top")}
            >
              Top comments
            </Button>
          </div>
        </div>
      </CardHeader>

      <CardContent className="space-y-6 pt-5">
        <LessonCommentComposer
          isSubmitting={createMutation.isPending}
          onSubmit={handleCreateRootComment}
        />

        {isLoading ? (
          <div className="space-y-4 pt-2">
            {Array.from({ length: 2 }).map((_, idx) => (
              <div key={idx} className="flex items-start gap-3">
                <Skeleton className="h-9 w-9 rounded-full" />
                <div className="flex-1 space-y-2">
                  <Skeleton className="h-4 w-40" />
                  <Skeleton className="h-12 w-full" />
                </div>
              </div>
            ))}
          </div>
        ) : isError ? (
          <div className="flex flex-col items-center justify-center gap-2 rounded-lg border border-destructive/30 bg-destructive/5 py-8 text-center">
            <p className="text-sm font-medium text-destructive">
              Failed to load lesson comments.
            </p>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => void refetch()}
            >
              <RefreshCw className="h-3.5 w-3.5" />
              Retry
            </Button>
          </div>
        ) : comments.length === 0 ? (
          <div className="rounded-lg border border-dashed py-8 text-center">
            <p className="text-sm font-medium text-foreground">No comments yet</p>
            <p className="mt-1 text-xs text-muted-foreground">
              Start the discussion or ask a mentor a question about this lesson.
            </p>
          </div>
        ) : (
          <div className="space-y-5 pt-1">
            {comments.map((comment) => (
              <LessonCommentItem
                key={comment.id}
                comment={comment}
                isCreatingReply={createMutation.isPending}
                isUpdating={updateMutation.isPending}
                isDeleting={deleteMutation.isPending}
                onReply={handleCreateReply}
                onUpdate={handleUpdateComment}
                onDelete={handleDeleteComment}
                onToggleLike={handleToggleLike}
                onTogglePin={handleTogglePin}
              />
            ))}
          </div>
        )}
      </CardContent>
    </Card>
  );
}
