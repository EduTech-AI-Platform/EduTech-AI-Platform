import {
  useCreateLessonNoteMutation,
  useDeleteLessonNoteMutation,
  useLessonNotesQuery,
  useUpdateLessonNoteMutation,
} from "@/features/coursemanagement/hooks/useLessonNotes";
import {
  formatVideoTimestamp,
  type LessonNote,
  type LessonNoteSort,
} from "@/features/coursemanagement/types/lesson-note.types";
import { Button } from "@/shared/components/ui/button";
import { Card, CardContent } from "@/shared/components/ui/card";
import { Skeleton } from "@/shared/components/ui/skeleton";
import { cn } from "@/shared/lib/utils";
import {
  ArrowDownWideNarrow,
  BookmarkPlus,
  Check,
  Clock,
  Pencil,
  Play,
  RefreshCw,
  StickyNote,
  Trash2,
  X,
} from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";

const MAX_NOTE_LENGTH = 2000;

interface LessonNotesPanelProps {
  courseId: string;
  lessonId: string;
  currentTimeSeconds: number;
  onSeekTo: (timestampSeconds: number) => void;
  focusTrigger?: number;
}

function getApiErrorMessage(error: unknown, fallback: string): string {
  if (error && typeof error === "object") {
    const maybeAxios = error as {
      response?: { data?: { message?: string } };
      message?: string;
    };
    const serverMessage = maybeAxios.response?.data?.message;
    if (typeof serverMessage === "string" && serverMessage.trim().length > 0) {
      return serverMessage;
    }
    if (typeof maybeAxios.message === "string" && maybeAxios.message.trim().length > 0) {
      return maybeAxios.message;
    }
  }
  return fallback;
}

function formatNoteDate(isoString: string): string {
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) return "";
  return date.toLocaleString(undefined, {
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export function LessonNotesPanel({
  courseId,
  lessonId,
  currentTimeSeconds,
  onSeekTo,
  focusTrigger = 0,
}: LessonNotesPanelProps) {
  const [sort, setSort] = useState<LessonNoteSort>("timestamp");
  const [draftContent, setDraftContent] = useState("");
  const [lockedTimestamp, setLockedTimestamp] = useState<number | null>(null);

  const [editingNoteId, setEditingNoteId] = useState<string | null>(null);
  const [editContent, setEditContent] = useState("");
  const [editTimestamp, setEditTimestamp] = useState<number | null>(null);

  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const composerRef = useRef<HTMLTextAreaElement | null>(null);

  const safeCurrentSeconds = Math.max(0, Math.floor(currentTimeSeconds));
  const capturedTimestamp = lockedTimestamp ?? safeCurrentSeconds;

  const {
    data: notes = [],
    isLoading,
    isError,
    refetch,
  } = useLessonNotesQuery(courseId, lessonId, sort);

  const createMutation = useCreateLessonNoteMutation(courseId, lessonId);
  const updateMutation = useUpdateLessonNoteMutation(courseId, lessonId);
  const deleteMutation = useDeleteLessonNoteMutation(courseId, lessonId);

  useEffect(() => {
    if (focusTrigger > 0) {
      setLockedTimestamp(safeCurrentSeconds);
      composerRef.current?.focus();
    }
    // Intentionally lock only when user explicitly clicks the quick-note trigger.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [focusTrigger]);

  const handleDraftChange = (value: string) => {
    if (value.length > MAX_NOTE_LENGTH) return;
    if (lockedTimestamp === null && value.trim().length > 0) {
      setLockedTimestamp(safeCurrentSeconds);
    } else if (value.length === 0) {
      setLockedTimestamp(null);
    }
    setDraftContent(value);
  };

  const handleCreateNote = async () => {
    const trimmed = draftContent.trim();
    if (!trimmed) {
      toast.error("Please enter note content before saving.");
      return;
    }

    try {
      await createMutation.mutateAsync({
        timestampSeconds: capturedTimestamp,
        content: trimmed,
      });
      setDraftContent("");
      setLockedTimestamp(null);
      toast.success(`Saved note at ${formatVideoTimestamp(capturedTimestamp)}`);
    } catch (error) {
      toast.error(getApiErrorMessage(error, "Failed to save note."));
    }
  };

  const handleStartEdit = (note: LessonNote) => {
    setConfirmDeleteId(null);
    setEditingNoteId(note.id);
    setEditContent(note.content);
    setEditTimestamp(note.timestampSeconds);
  };

  const handleCancelEdit = () => {
    setEditingNoteId(null);
    setEditContent("");
    setEditTimestamp(null);
  };

  const handleSaveEdit = async (note: LessonNote) => {
    const trimmed = editContent.trim();
    if (!trimmed) {
      toast.error("Note content cannot be empty.");
      return;
    }

    try {
      await updateMutation.mutateAsync({
        noteId: note.id,
        input: {
          content: trimmed,
          ...(editTimestamp !== null && editTimestamp !== note.timestampSeconds
            ? { timestampSeconds: editTimestamp }
            : {}),
        },
      });
      handleCancelEdit();
      toast.success("Note updated.");
    } catch (error) {
      toast.error(getApiErrorMessage(error, "Failed to update note."));
    }
  };

  const handleDeleteNote = async (noteId: string) => {
    try {
      await deleteMutation.mutateAsync(noteId);
      setConfirmDeleteId(null);
      if (editingNoteId === noteId) {
        handleCancelEdit();
      }
      toast.success("Note deleted.");
    } catch (error) {
      toast.error(getApiErrorMessage(error, "Failed to delete note."));
    }
  };

  return (
    <Card className="py-4">
      <CardContent className="space-y-4">
        {/* Composer */}
        <div className="space-y-2.5 rounded-lg border bg-muted/20 p-3.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <span className="inline-flex items-center gap-1.5 rounded-md bg-blue-600 px-2.5 py-1 font-mono text-xs font-semibold text-white">
                <Clock className="h-3.5 w-3.5" />
                {formatVideoTimestamp(capturedTimestamp)}
              </span>
              <span className="text-xs font-medium text-muted-foreground">
                Create a timestamped note
              </span>
            </div>

            {lockedTimestamp !== null && lockedTimestamp !== safeCurrentSeconds ? (
              <Button
                type="button"
                size="sm"
                variant="ghost"
                className="h-7 px-2 text-xs text-blue-700 hover:bg-blue-50 hover:text-blue-800"
                onClick={() => setLockedTimestamp(safeCurrentSeconds)}
              >
                <RefreshCw className="mr-1 h-3 w-3" />
                Sync to {formatVideoTimestamp(safeCurrentSeconds)}
              </Button>
            ) : null}
          </div>

          <textarea
            ref={composerRef}
            id={`notes-${lessonId}`}
            value={draftContent}
            onChange={(event) => handleDraftChange(event.target.value)}
            onKeyDown={(event) => {
              if ((event.ctrlKey || event.metaKey) && event.key === "Enter") {
                event.preventDefault();
                void handleCreateNote();
              }
            }}
            placeholder={`Write a note at ${formatVideoTimestamp(capturedTimestamp)}... (Ctrl+Enter to save)`}
            rows={3}
            disabled={createMutation.isPending}
            className="w-full resize-y rounded-md border bg-background p-3 text-sm text-foreground placeholder:text-muted-foreground focus:border-blue-500 focus:outline-none"
          />

          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-xs text-muted-foreground">
              {draftContent.length}/{MAX_NOTE_LENGTH} characters
            </span>
            <div className="flex items-center gap-2">
              {draftContent.length > 0 ? (
                <Button
                  type="button"
                  size="sm"
                  variant="ghost"
                  disabled={createMutation.isPending}
                  onClick={() => {
                    setDraftContent("");
                    setLockedTimestamp(null);
                  }}
                >
                  Clear
                </Button>
              ) : null}
              <Button
                type="button"
                size="sm"
                disabled={createMutation.isPending || draftContent.trim().length === 0}
                onClick={() => void handleCreateNote()}
              >
                <BookmarkPlus className="mr-1.5 h-4 w-4" />
                {createMutation.isPending
                  ? "Saving..."
                  : `Save note at ${formatVideoTimestamp(capturedTimestamp)}`}
              </Button>
            </div>
          </div>
        </div>

        {/* Toolbar */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-b pb-2.5">
          <div className="flex items-center gap-2 text-sm font-medium text-foreground">
            <StickyNote className="h-4 w-4 text-blue-600" />
            <span>
              {notes.length} {notes.length === 1 ? "Note" : "Notes"}
            </span>
          </div>

          <div className="flex items-center gap-1.5">
            <ArrowDownWideNarrow className="h-3.5 w-3.5 text-muted-foreground" />
            <Button
              type="button"
              size="sm"
              variant={sort === "timestamp" ? "secondary" : "ghost"}
              className="h-7 px-2.5 text-xs"
              onClick={() => setSort("timestamp")}
            >
              Video timeline
            </Button>
            <Button
              type="button"
              size="sm"
              variant={sort === "newest" ? "secondary" : "ghost"}
              className="h-7 px-2.5 text-xs"
              onClick={() => setSort("newest")}
            >
              Newest
            </Button>
          </div>
        </div>

        {/* Notes list */}
        {isLoading ? (
          <div className="space-y-3" aria-label="Loading notes">
            <Skeleton className="h-20 w-full rounded-lg" />
            <Skeleton className="h-20 w-full rounded-lg" />
          </div>
        ) : isError ? (
          <div className="flex flex-col items-center justify-center gap-2 rounded-lg border border-dashed py-6 text-center">
            <p className="text-sm text-destructive">
              Could not load your notes for this video.
            </p>
            <Button type="button" size="sm" variant="outline" onClick={() => void refetch()}>
              <RefreshCw className="mr-1.5 h-3.5 w-3.5" />
              Retry
            </Button>
          </div>
        ) : notes.length === 0 ? (
          <div className="flex flex-col items-center justify-center gap-1.5 rounded-lg border border-dashed py-8 text-center">
            <StickyNote className="h-7 w-7 text-muted-foreground/60" />
            <p className="text-sm font-medium text-foreground">No notes yet for this video</p>
            <p className="max-w-sm text-xs text-muted-foreground">
              Add a note while watching and click any saved timestamp to jump right back to that
              moment.
            </p>
          </div>
        ) : (
          <div className="space-y-2.5">
            {notes.map((note) => {
              const isEditing = editingNoteId === note.id;
              const isConfirmingDelete = confirmDeleteId === note.id;
              const isNearCurrent = Math.abs(safeCurrentSeconds - note.timestampSeconds) <= 3;

              return (
                <div
                  key={note.id}
                  className={cn(
                    "rounded-lg border p-3.5 transition-colors",
                    isNearCurrent && !isEditing
                      ? "border-blue-300 bg-blue-50/50"
                      : "bg-background hover:bg-muted/30",
                  )}
                >
                  {isEditing ? (
                    <div className="space-y-2.5">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="inline-flex items-center gap-1 rounded bg-blue-100 px-2 py-0.5 font-mono text-xs font-semibold text-blue-800">
                          <Clock className="h-3 w-3" />
                          {formatVideoTimestamp(editTimestamp ?? note.timestampSeconds)}
                        </span>
                        {editTimestamp !== safeCurrentSeconds ? (
                          <Button
                            type="button"
                            size="sm"
                            variant="ghost"
                            className="h-7 px-2 text-xs text-blue-700"
                            onClick={() => setEditTimestamp(safeCurrentSeconds)}
                          >
                            <RefreshCw className="mr-1 h-3 w-3" />
                            Use current ({formatVideoTimestamp(safeCurrentSeconds)})
                          </Button>
                        ) : null}
                      </div>

                      <textarea
                        value={editContent}
                        onChange={(event) => {
                          if (event.target.value.length <= MAX_NOTE_LENGTH) {
                            setEditContent(event.target.value);
                          }
                        }}
                        rows={3}
                        disabled={updateMutation.isPending}
                        aria-label="Edit note content"
                        className="w-full resize-y rounded-md border bg-background p-2.5 text-sm text-foreground focus:border-blue-500 focus:outline-none"
                      />

                      <div className="flex items-center justify-end gap-2">
                        <Button
                          type="button"
                          size="sm"
                          variant="ghost"
                          disabled={updateMutation.isPending}
                          onClick={handleCancelEdit}
                        >
                          <X className="mr-1 h-3.5 w-3.5" />
                          Cancel
                        </Button>
                        <Button
                          type="button"
                          size="sm"
                          disabled={updateMutation.isPending || editContent.trim().length === 0}
                          onClick={() => void handleSaveEdit(note)}
                        >
                          <Check className="mr-1 h-3.5 w-3.5" />
                          {updateMutation.isPending ? "Saving..." : "Save changes"}
                        </Button>
                      </div>
                    </div>
                  ) : (
                    <div className="flex items-start gap-3">
                      <button
                        type="button"
                        onClick={() => onSeekTo(note.timestampSeconds)}
                        title={`Jump video to ${note.formattedTimestamp}`}
                        aria-label={`Jump to ${note.formattedTimestamp}`}
                        className="mt-0.5 inline-flex shrink-0 items-center gap-1 rounded-md bg-blue-100 px-2.5 py-1 font-mono text-xs font-semibold text-blue-800 transition-colors hover:bg-blue-600 hover:text-white"
                      >
                        <Play className="h-3 w-3 fill-current" />
                        {note.formattedTimestamp}
                      </button>

                      <div className="min-w-0 flex-1 space-y-1">
                        <button
                          type="button"
                          onClick={() => onSeekTo(note.timestampSeconds)}
                          className="block w-full text-left text-sm leading-relaxed whitespace-pre-wrap text-foreground hover:text-blue-700"
                        >
                          {note.content}
                        </button>
                        {note.updatedAt ? (
                          <p className="text-[11px] text-muted-foreground">
                            {formatNoteDate(note.updatedAt)}
                          </p>
                        ) : null}
                      </div>

                      <div className="flex shrink-0 items-center gap-1">
                        {isConfirmingDelete ? (
                          <>
                            <Button
                              type="button"
                              size="sm"
                              variant="destructive"
                              className="h-7 px-2 text-xs"
                              disabled={deleteMutation.isPending}
                              onClick={() => void handleDeleteNote(note.id)}
                            >
                              Delete
                            </Button>
                            <Button
                              type="button"
                              size="sm"
                              variant="ghost"
                              className="h-7 px-2 text-xs"
                              disabled={deleteMutation.isPending}
                              onClick={() => setConfirmDeleteId(null)}
                            >
                              Cancel
                            </Button>
                          </>
                        ) : (
                          <>
                            <Button
                              type="button"
                              size="icon"
                              variant="ghost"
                              className="h-7 w-7 text-muted-foreground hover:text-foreground"
                              aria-label="Edit note"
                              onClick={() => handleStartEdit(note)}
                            >
                              <Pencil className="h-3.5 w-3.5" />
                            </Button>
                            <Button
                              type="button"
                              size="icon"
                              variant="ghost"
                              className="h-7 w-7 text-muted-foreground hover:text-destructive"
                              aria-label="Delete note"
                              onClick={() => setConfirmDeleteId(note.id)}
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </Button>
                          </>
                        )}
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </CardContent>
    </Card>
  );
}
