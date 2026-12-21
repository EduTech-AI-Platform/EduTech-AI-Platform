import {
  computeInitials,
  LessonCommentComposer,
} from "@/features/coursemanagement/components/lesson-comment/LessonCommentComposer";
import type { LessonComment } from "@/features/coursemanagement/types/lesson-comment.types";
import { Badge } from "@/shared/components/ui/badge";
import { Button } from "@/shared/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/shared/components/ui/dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/shared/components/ui/dropdown-menu";
import { Textarea } from "@/shared/components/ui/textarea";
import { cn } from "@/shared/lib/utils";
import {
  ChevronDown,
  ChevronUp,
  GraduationCap,
  MessageSquareReply,
  MoreVertical,
  Pencil,
  Pin,
  PinOff,
  ThumbsUp,
  Trash2,
} from "lucide-react";
import { useEffect, useRef, useState } from "react";

export function formatRelativeCommentTime(isoDate?: string | null): string {
  if (!isoDate) return "";
  const parsed = new Date(isoDate);
  if (Number.isNaN(parsed.getTime())) return isoDate;

  const diffSeconds = Math.round((parsed.getTime() - Date.now()) / 1000);
  const absSeconds = Math.abs(diffSeconds);
  if (absSeconds < 45) return "just now";

  const rtf = new Intl.RelativeTimeFormat("en", { numeric: "auto" });
  const minutes = Math.round(diffSeconds / 60);
  if (Math.abs(minutes) < 60) return rtf.format(minutes, "minute");

  const hours = Math.round(diffSeconds / 3600);
  if (Math.abs(hours) < 24) return rtf.format(hours, "hour");

  const days = Math.round(diffSeconds / 86400);
  if (Math.abs(days) < 30) return rtf.format(days, "day");

  const months = Math.round(diffSeconds / (86400 * 30));
  if (Math.abs(months) < 12) return rtf.format(months, "month");

  const years = Math.round(diffSeconds / (86400 * 365));
  return rtf.format(years, "year");
}

interface LessonCommentItemProps {
  comment: LessonComment;
  isReply?: boolean;
  isCreatingReply?: boolean;
  isUpdating?: boolean;
  isDeleting?: boolean;
  onReply: (parentCommentId: number, content: string) => Promise<void>;
  onUpdate: (commentId: string, content: string) => Promise<void>;
  onDelete: (commentId: string) => Promise<void>;
  onToggleLike: (commentId: string) => Promise<void>;
  onTogglePin: (commentId: string) => Promise<void>;
}

export function LessonCommentItem({
  comment,
  isReply = false,
  isCreatingReply = false,
  isUpdating = false,
  isDeleting = false,
  onReply,
  onUpdate,
  onDelete,
  onToggleLike,
  onTogglePin,
}: LessonCommentItemProps) {
  const [isReplying, setIsReplying] = useState(false);
  const [isEditing, setIsEditing] = useState(false);
  const [editDraft, setEditDraft] = useState(comment.content);
  const [confirmDeleteOpen, setConfirmDeleteOpen] = useState(false);
  const [repliesExpanded, setRepliesExpanded] = useState(true);
  const prevReplyCountRef = useRef(comment.replies?.length ?? 0);

  useEffect(() => {
    const currentLen = comment.replies?.length ?? 0;
    if (currentLen > prevReplyCountRef.current) {
      setRepliesExpanded(true);
    }
    prevReplyCountRef.current = currentLen;
  }, [comment.replies?.length]);

  const hasMenuActions = comment.canPin || comment.canEdit || comment.canDelete;
  const replies = comment.replies ?? [];

  const handleSaveEdit = async (event: React.FormEvent) => {
    event.preventDefault();
    const trimmed = editDraft.trim();
    if (!trimmed) return;
    await onUpdate(comment.id, trimmed);
    setIsEditing(false);
  };

  const handleReplySubmit = async (content: string) => {
    await onReply(Number(comment.id), content);
    setIsReplying(false);
    setRepliesExpanded(true);
  };

  const handleConfirmDelete = async () => {
    await onDelete(comment.id);
    setConfirmDeleteOpen(false);
  };

  return (
    <div className={cn("group flex items-start gap-3", isReply && "pt-3")}>
      {comment.authorAvatarUrl ? (
        <img
          src={comment.authorAvatarUrl}
          alt={comment.authorName}
          className={cn(
            "shrink-0 rounded-full border object-cover",
            isReply ? "h-7 w-7" : "h-9 w-9",
          )}
        />
      ) : (
        <div
          aria-hidden="true"
          className={cn(
            "flex shrink-0 items-center justify-center rounded-full font-semibold",
            isReply ? "h-7 w-7 text-xs" : "h-9 w-9 text-xs",
            comment.isMentor
              ? "bg-primary text-primary-foreground"
              : "bg-muted text-foreground",
          )}
        >
          {computeInitials(comment.authorName)}
        </div>
      )}

      <div className="min-w-0 flex-1 space-y-1.5">
        {comment.pinned ? (
          <div className="inline-flex items-center gap-1 text-[11px] font-medium text-muted-foreground">
            <Pin className="h-3 w-3 text-primary" />
            <span>Pinned by Mentor</span>
          </div>
        ) : null}

        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-1.5">
            <span
              className={cn(
                "text-sm font-semibold",
                comment.isMentor
                  ? "rounded-full bg-primary/10 px-2.5 py-0.5 text-primary"
                  : "text-foreground",
              )}
            >
              {comment.authorName}
            </span>

            {comment.isMentor ? (
              <Badge variant="secondary" className="gap-1 text-[10px] font-semibold">
                <GraduationCap className="h-3 w-3 text-primary" />
                {comment.authorRole}
              </Badge>
            ) : null}

            <span className="text-xs text-muted-foreground">
              {formatRelativeCommentTime(comment.createdAt)}
            </span>

            {comment.edited ? (
              <span className="text-[11px] italic text-muted-foreground">(edited)</span>
            ) : null}
          </div>

          {hasMenuActions ? (
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon-sm"
                  aria-label={`Actions for comment by ${comment.authorName}`}
                  className="h-7 w-7 text-muted-foreground"
                >
                  <MoreVertical className="h-4 w-4" />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end">
                {comment.canPin ? (
                  <DropdownMenuItem onClick={() => void onTogglePin(comment.id)}>
                    {comment.pinned ? (
                      <>
                        <PinOff className="h-4 w-4" />
                        Unpin comment
                      </>
                    ) : (
                      <>
                        <Pin className="h-4 w-4" />
                        Pin comment
                      </>
                    )}
                  </DropdownMenuItem>
                ) : null}

                {comment.canEdit ? (
                  <DropdownMenuItem
                    onClick={() => {
                      setEditDraft(comment.content);
                      setIsEditing(true);
                    }}
                  >
                    <Pencil className="h-4 w-4" />
                    Edit
                  </DropdownMenuItem>
                ) : null}

                {comment.canDelete ? (
                  <DropdownMenuItem
                    className="text-destructive focus:text-destructive"
                    onClick={() => setConfirmDeleteOpen(true)}
                  >
                    <Trash2 className="h-4 w-4" />
                    Delete
                  </DropdownMenuItem>
                ) : null}
              </DropdownMenuContent>
            </DropdownMenu>
          ) : null}
        </div>

        {isEditing ? (
          <form onSubmit={handleSaveEdit} className="space-y-2 pt-1">
            <Textarea
              value={editDraft}
              onChange={(e) => setEditDraft(e.target.value)}
              rows={3}
              maxLength={2000}
              aria-label="Edit comment content"
              disabled={isUpdating}
              className="text-sm"
            />
            <div className="flex items-center justify-end gap-2">
              <Button
                type="button"
                variant="ghost"
                size="sm"
                disabled={isUpdating}
                onClick={() => setIsEditing(false)}
              >
                Cancel
              </Button>
              <Button
                type="submit"
                size="sm"
                disabled={!editDraft.trim() || isUpdating}
              >
                {isUpdating ? "Saving..." : "Save"}
              </Button>
            </div>
          </form>
        ) : (
          <p className="whitespace-pre-wrap break-words text-sm leading-relaxed text-foreground">
            {comment.content}
          </p>
        )}

        <div className="flex items-center gap-1 pt-0.5">
          <Button
            type="button"
            variant="ghost"
            size="sm"
            aria-pressed={comment.likedByMe}
            aria-label={`Like comment by ${comment.authorName}`}
            onClick={() => void onToggleLike(comment.id)}
            className={cn(
              "h-7 gap-1.5 rounded-full px-2.5 text-xs",
              comment.likedByMe
                ? "bg-primary/10 font-semibold text-primary hover:bg-primary/15"
                : "text-muted-foreground",
            )}
          >
            <ThumbsUp className={cn("h-3.5 w-3.5", comment.likedByMe && "fill-current")} />
            {comment.likeCount > 0 ? (
              <span className="tabular-nums">{comment.likeCount}</span>
            ) : null}
          </Button>

          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={() => setIsReplying((prev) => !prev)}
            className="h-7 gap-1 rounded-full px-2.5 text-xs text-muted-foreground"
          >
            <MessageSquareReply className="h-3.5 w-3.5" />
            Reply
          </Button>
        </div>

        {isReplying ? (
          <div className="pt-2">
            <LessonCommentComposer
              compact
              autoFocus
              initialValue={isReply ? `@${comment.authorName} ` : ""}
              placeholder={`Reply to ${comment.authorName}...`}
              submitLabel="Reply"
              isSubmitting={isCreatingReply}
              onSubmit={handleReplySubmit}
              onCancel={() => setIsReplying(false)}
            />
          </div>
        ) : null}

        {!isReply && replies.length > 0 ? (
          <div className="pt-1">
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => setRepliesExpanded((prev) => !prev)}
              className="h-7 gap-1.5 rounded-full px-2.5 text-xs font-semibold text-primary hover:bg-primary/10 hover:text-primary"
            >
              {repliesExpanded ? (
                <ChevronUp className="h-3.5 w-3.5" />
              ) : (
                <ChevronDown className="h-3.5 w-3.5" />
              )}
              {replies.length} {replies.length === 1 ? "reply" : "replies"}
            </Button>

            {repliesExpanded ? (
              <div className="mt-1 space-y-1 border-l-2 border-muted pl-3 sm:pl-4">
                {replies.map((reply) => (
                  <LessonCommentItem
                    key={reply.id}
                    comment={reply}
                    isReply
                    isCreatingReply={isCreatingReply}
                    isUpdating={isUpdating}
                    isDeleting={isDeleting}
                    onReply={onReply}
                    onUpdate={onUpdate}
                    onDelete={onDelete}
                    onToggleLike={onToggleLike}
                    onTogglePin={onTogglePin}
                  />
                ))}
              </div>
            ) : null}
          </div>
        ) : null}
      </div>

      <Dialog open={confirmDeleteOpen} onOpenChange={setConfirmDeleteOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Delete comment?</DialogTitle>
            <DialogDescription>
              This will permanently delete this comment
              {!isReply && replies.length > 0
                ? ` and its ${replies.length} ${replies.length === 1 ? "reply" : "replies"}`
                : ""}
              .
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              disabled={isDeleting}
              onClick={() => setConfirmDeleteOpen(false)}
            >
              Cancel
            </Button>
            <Button
              type="button"
              variant="destructive"
              disabled={isDeleting}
              onClick={() => void handleConfirmDelete()}
            >
              {isDeleting ? "Deleting..." : "Delete"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
