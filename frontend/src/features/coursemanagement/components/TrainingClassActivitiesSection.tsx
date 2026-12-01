import { useCallback, useState } from "react";
import { useBeforeUnload, useSearchParams } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { isAxiosError } from "axios";
import dayjs from "dayjs";
import { ChevronLeft, ChevronRight, Loader2, Pencil, Plus, RefreshCw, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Badge } from "@/shared/components/ui/badge";
import { Button } from "@/shared/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/shared/components/ui/dialog";
import { Label } from "@/shared/components/ui/label";
import { Pagination, PaginationContent, PaginationItem } from "@/shared/components/ui/pagination";
import { Checkbox } from "@/shared/components/ui/checkbox";
import { usePermissions } from "@/shared/hooks/usePermissions";
import { Textarea } from "@/shared/components/ui/textarea";
import { extractApiErrorMessage } from "@/shared/utils/error.utils";
import { classActivityApi, classActivityQueryKeys } from "../api/class-activity.api";
import type { ClassActivityDTO } from "../types/class-activity.types";

const PAGE_SIZE = 20;
const MAX_COMMENT_LENGTH = 2000;
interface CommentDraft {
  comment: ClassActivityDTO | null;
  content: string;
}

interface TrainingClassActivitiesSectionProps {
  trainingClassId: number;
  active: boolean;
}

export function TrainingClassActivitiesSection({ trainingClassId, active }: TrainingClassActivitiesSectionProps) {
  const client = useQueryClient();
  const [searchParams, setSearchParams] = useSearchParams();
  const { hasPermission } = usePermissions();
  const selection = searchParams.get("activity") ?? "none";
  const types: Array<"COMMENT" | "HISTORY"> = selection === "none" ? []
    : selection === "comments" ? ["COMMENT"] : selection === "history" ? ["HISTORY"] : ["COMMENT", "HISTORY"];
  const queryTypes: Array<"COMMENT" | "HISTORY"> = types.length > 0 ? types : ["COMMENT", "HISTORY"];
  const filterKey = `${trainingClassId}:${selection}`;
  const [pagination, setPagination] = useState({ key: filterKey, page: 0 });
  const page = pagination.key === filterKey ? pagination.page : 0;
  const setPage = (value: number) => setPagination({ key: filterKey, page: value });
  const tab = "activities";
  const canCreate = hasPermission("CLASS_ACTIVITY_CREATE");
  const canEdit = hasPermission("CLASS_ACTIVITY_UPDATE");
  const canDelete = hasPermission("CLASS_ACTIVITY_DELETE");
  function toggleType(type: "COMMENT" | "HISTORY", checked: boolean) {
    const nextTypes = new Set(types);
    if (checked) nextTypes.add(type); else nextTypes.delete(type);
    setSearchParams((previous) => {
      const next = new URLSearchParams(previous);
      next.set("activity", nextTypes.size === 2 ? "all" : nextTypes.has("COMMENT") ? "comments" : nextTypes.has("HISTORY") ? "history" : "none");
      return next;
    });
  }
  const [draft, setDraft] = useState<CommentDraft | null>(null);
  const [discarding, setDiscarding] = useState(false);
  const [removing, setRemoving] = useState<ClassActivityDTO | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const query = useQuery({
    queryKey: classActivityQueryKeys.classPage(trainingClassId, selection, page, PAGE_SIZE),
    queryFn: ({ signal }) => classActivityApi.getForClass(trainingClassId, queryTypes, page, PAGE_SIZE, signal),
    enabled: active && Number.isSafeInteger(trainingClassId) && trainingClassId > 0,
    retry: false,
  });

  const save = useMutation({
    mutationFn: ({ comment, content }: CommentDraft) => comment
      ? classActivityApi.updateForClass(trainingClassId, comment.id, { content: content.trim() })
      : classActivityApi.createForClass(trainingClassId, { content: content.trim() }),
    onSuccess: async (_, submitted) => {
      if (!submitted.comment) setPage(0);
      await client.invalidateQueries({ queryKey: classActivityQueryKeys.all });
      setDraft(null);
      setDiscarding(false);
      setFormError(null);
      toast.success(submitted.comment ? "Comment updated." : "Comment added.");
    },
    onError: (error: unknown) => setFormError(extractApiErrorMessage(error, "Failed to save comment.")),
  });

  const remove = useMutation({
    mutationFn: (commentId: number) => classActivityApi.deleteForClass(trainingClassId, commentId),
    onSuccess: async () => {
      const lastPage = Math.max(0, Math.ceil(((query.data?.totalElements ?? 1) - 1) / PAGE_SIZE) - 1);
      setPage(Math.min(page, lastPage));
      await client.invalidateQueries({ queryKey: classActivityQueryKeys.all });
      setRemoving(null);
      setFormError(null);
      toast.success("Comment deleted.");
    },
    onError: (error: unknown) => setFormError(extractApiErrorMessage(error, "Failed to delete comment.")),
  });

  const pending = save.isPending || remove.isPending;
  const dirty = draft !== null && draft.content !== (draft.comment?.content ?? "");
  useBeforeUnload(useCallback((event: BeforeUnloadEvent) => {
    if (dirty || pending) event.preventDefault();
  }, [dirty, pending]));

  function closeEditor() {
    if (pending) return;
    if (dirty) { setDiscarding(true); return; }
    setDraft(null);
    setFormError(null);
  }

  function openEditor(comment: ClassActivityDTO | null) {
    setFormError(null);
    setDiscarding(false);
    setDraft({ comment, content: comment?.content ?? "" });
  }

  const status = isAxiosError(query.error) ? query.error.response?.status : undefined;
  const errorMessage = status === 403
    ? `You do not have permission to view ${tab}.`
    : status === 404 ? "Class not found."
      : `Failed to load ${tab}. Please try again.`;
  const totalPages = query.data?.totalPages ?? 0;

  return (
    <section aria-label="Class activities" className="min-w-0 rounded-xl border bg-card shadow-xs">
      <header className="flex flex-wrap items-center justify-between gap-3 border-b p-4 sm:px-6">
        <div>
          <h2 className="text-base font-semibold">Activities</h2>
          <p className="text-sm text-muted-foreground">Class comments and history, newest first.</p>
        </div>
        <div className="flex items-center gap-2">
          <Button type="button" variant="outline" size="sm" disabled={query.isFetching || pending} onClick={() => void query.refetch()}>
            <RefreshCw aria-hidden="true" className={`h-4 w-4 ${query.isFetching ? "animate-spin" : ""}`} /> Refresh {tab}
          </Button>
          {canCreate && <Button type="button" size="sm" disabled={pending} onClick={() => openEditor(null)}>
            <Plus aria-hidden="true" className="h-4 w-4" /> Add comment
          </Button>}
        </div>
      </header>

      <div className="space-y-5 p-4 sm:p-6">
        <fieldset className="flex flex-wrap items-center gap-5" aria-label="Activity types">
          <legend className="mb-2 text-sm text-muted-foreground">Show</legend>
          <Label className="flex items-center gap-2"><Checkbox checked={types.includes("COMMENT")} onCheckedChange={(checked) => toggleType("COMMENT", checked === true)} /> Comments</Label>
          <Label className="flex items-center gap-2"><Checkbox checked={types.includes("HISTORY")} onCheckedChange={(checked) => toggleType("HISTORY", checked === true)} /> History</Label>
        </fieldset>
        <div aria-busy={query.isFetching} className="mt-5">
          {query.isPending ? (
            <p role="status" className="flex items-center justify-center gap-2 p-8 text-sm text-muted-foreground">
              <Loader2 aria-hidden="true" className="h-5 w-5 animate-spin" /> Loading {tab}...
            </p>
          ) : query.isError ? (
            <div className="space-y-3 rounded-lg border border-destructive/20 p-6 text-center">
              <p role="alert" className="text-sm text-destructive">{errorMessage}</p>
              <Button type="button" variant="outline" disabled={query.isFetching} onClick={() => void query.refetch()}>Retry {tab}</Button>
            </div>
          ) : query.data ? (
            <>
              {query.data.content.length === 0 ? (
                <div className="rounded-lg border border-dashed p-8 text-center text-sm text-muted-foreground">
                  <p>{page > 0 ? "No activities on this page." : "No activities recorded for this selection yet."}</p>
                </div>
              ) : (
                <ol aria-label="Class activities timeline" className="space-y-6">
                  {query.data.content.map((activity) => (
                    <li key={activity.id} className="relative flex min-w-0 gap-3 before:absolute before:bottom-[-1.5rem] before:left-5 before:top-10 before:border-l before:border-border last:before:hidden sm:gap-4">
                      <ActivityAvatar activity={activity} />
                      <div className="min-w-0 flex-1 space-y-2 pb-1">
                        <div className="flex flex-wrap items-start justify-between gap-2">
                          <div className="min-w-0 flex-1">
                            <p className="font-semibold [overflow-wrap:anywhere]">{activity.actorDisplayName || (activity.actorId == null ? "System" : "Unknown user")}</p>
                            <p className="mt-1 whitespace-pre-wrap text-sm [overflow-wrap:anywhere]">{activity.content}</p>
                          </div>
                          {activity.type === "COMMENT" && <div className="flex shrink-0 gap-1">
                            <Button type="button" variant="ghost" size="sm" disabled={pending || !canEdit} onClick={() => openEditor(activity)} aria-label={`Edit comment by ${activity.actorDisplayName}`}>
                              <Pencil aria-hidden="true" className="h-4 w-4" /><span className="hidden sm:inline">Edit</span>
                            </Button>
                            <Button type="button" variant="ghost" size="sm" className="text-destructive hover:text-destructive" disabled={pending || !canDelete} onClick={() => { setFormError(null); setRemoving(activity); }} aria-label={`Delete comment by ${activity.actorDisplayName}`}>
                              <Trash2 aria-hidden="true" className="h-4 w-4" /><span className="hidden sm:inline">Delete</span>
                            </Button>
                          </div>}
                        </div>
                        {activity.reason && <p className="whitespace-pre-wrap text-sm [overflow-wrap:anywhere]"><span className="font-medium">Reason: </span>{activity.reason}</p>}
                        <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
                          <time dateTime={activity.createdAt}>{dayjs(activity.createdAt).format("DD-MMM-YYYY HH:mm:ss")}</time>
                          <Badge variant="secondary" className="text-[10px]">{activity.type}</Badge>
                          {activity.type === "COMMENT" && activity.updatedAt && dayjs(activity.updatedAt).isAfter(activity.createdAt) && (
                            <span title={dayjs(activity.updatedAt).format("DD-MMM-YYYY HH:mm:ss")}>(edited)</span>
                          )}
                        </div>
                      </div>
                    </li>
                  ))}
                </ol>
              )}
              <div className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t pt-4 text-sm text-muted-foreground">
                <p role="status">{query.data.totalElements} {tab} · Page {page + 1} of {Math.max(1, totalPages)}</p>
                <Pagination aria-label={`${tab} pagination`} className="mx-0 w-auto">
                  <PaginationContent>
                    <PaginationItem><Button type="button" variant="outline" size="sm" disabled={page === 0 || query.isFetching || pending} onClick={() => setPage(page - 1)}>
                      <ChevronLeft aria-hidden="true" className="h-4 w-4" /> Previous
                    </Button></PaginationItem>
                    <PaginationItem><Button type="button" variant="outline" size="sm" disabled={page >= totalPages - 1 || query.isFetching || pending} onClick={() => setPage(page + 1)}>
                      Next <ChevronRight aria-hidden="true" className="h-4 w-4" />
                    </Button></PaginationItem>
                  </PaginationContent>
                </Pagination>
              </div>
            </>
          ) : null}
        </div>
      </div>

      <Dialog open={draft !== null} onOpenChange={(open) => { if (!open) closeEditor(); }}>
        <DialogContent showCloseButton={!pending && !discarding} onEscapeKeyDown={(event) => { if (pending || discarding) event.preventDefault(); }} onPointerDownOutside={(event) => { if (pending || discarding) event.preventDefault(); }}>
          <DialogHeader>
            <DialogTitle>{discarding ? "Discard unsaved comment?" : draft?.comment ? "Edit comment" : "Add comment"}</DialogTitle>
            <DialogDescription>{discarding ? "Your comment changes will not be saved." : "Write up to 2,000 characters. Your comment is saved when you submit this form."}</DialogDescription>
          </DialogHeader>
          {discarding ? <DialogFooter>
            <Button type="button" variant="outline" onClick={() => setDiscarding(false)}>Keep editing</Button>
            <Button type="button" variant="destructive" onClick={() => { setDraft(null); setDiscarding(false); setFormError(null); }}>Discard changes</Button>
          </DialogFooter> : <form className="space-y-4" onSubmit={(event) => {
            event.preventDefault();
            if (!draft || pending) return;
            if (!draft.content.trim()) { setFormError("Comment content is required."); return; }
            if (draft.content.length > MAX_COMMENT_LENGTH) { setFormError("Comment must not exceed 2,000 characters."); return; }
            setFormError(null);
            save.mutate(draft);
          }}>
            <div className="space-y-2">
              <Label htmlFor="class-activity-content">Comment</Label>
              <Textarea id="class-activity-content" autoFocus rows={5} maxLength={MAX_COMMENT_LENGTH} disabled={pending} value={draft?.content ?? ""}
                aria-invalid={Boolean(formError)} aria-describedby={formError ? "class-activity-error class-activity-count" : "class-activity-count"}
                onChange={(event) => { setDraft((previous) => previous ? { ...previous, content: event.target.value } : previous); setFormError(null); }} />
              <p id="class-activity-count" className="text-right text-xs text-muted-foreground">{draft?.content.length ?? 0}/{MAX_COMMENT_LENGTH}</p>
            </div>
            {formError && <p id="class-activity-error" role="alert" className="text-sm text-destructive">{formError}</p>}
            <DialogFooter>
              <Button type="button" variant="outline" disabled={pending} onClick={closeEditor}>Cancel</Button>
              <Button type="submit" disabled={pending || !draft?.content.trim() || Boolean(draft.comment && !dirty)}>
                {save.isPending && <Loader2 aria-hidden="true" className="h-4 w-4 animate-spin" />}
                {save.isPending ? "Saving..." : draft?.comment ? "Save comment" : "Add comment"}
              </Button>
            </DialogFooter>
          </form>}
        </DialogContent>
      </Dialog>

      <Dialog open={removing !== null} onOpenChange={(open) => { if (!open && !pending) { setRemoving(null); setFormError(null); } }}>
        <DialogContent showCloseButton={!pending} onEscapeKeyDown={(event) => { if (pending) event.preventDefault(); }} onPointerDownOutside={(event) => { if (pending) event.preventDefault(); }}>
          <DialogHeader>
            <DialogTitle>Delete comment?</DialogTitle>
            <DialogDescription>This comment will be permanently deleted.</DialogDescription>
          </DialogHeader>
          <p className="max-h-48 overflow-y-auto whitespace-pre-wrap rounded-md bg-muted p-3 text-sm [overflow-wrap:anywhere]">{removing?.content}</p>
          {formError && <p role="alert" className="text-sm text-destructive">{formError}</p>}
          <DialogFooter>
            <Button type="button" variant="outline" disabled={pending} onClick={() => { setRemoving(null); setFormError(null); }}>Cancel</Button>
            <Button type="button" variant="destructive" disabled={pending} onClick={() => { if (removing && !pending) { setFormError(null); remove.mutate(removing.id); } }}>
              {remove.isPending && <Loader2 aria-hidden="true" className="h-4 w-4 animate-spin" />}{remove.isPending ? "Deleting..." : "Delete comment"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </section>
  );
}

function ActivityAvatar({ activity }: { activity: ClassActivityDTO }) {
  const [failedUrl, setFailedUrl] = useState<string | null>(null);
  const name = activity.actorDisplayName || "System";
  const initials = name.trim().split(/\s+/).map((part) => part[0]).slice(0, 2).join("").toUpperCase();
  return (
    <div aria-hidden="true" className="relative z-10 flex h-10 w-10 shrink-0 items-center justify-center overflow-hidden rounded-full bg-slate-400 text-xs font-semibold text-white">
      {activity.avatarUrl && failedUrl !== activity.avatarUrl
        ? <img src={activity.avatarUrl} alt="" loading="lazy" className="h-full w-full object-cover" onError={() => setFailedUrl(activity.avatarUrl)} />
        : initials}
    </div>
  );
}
