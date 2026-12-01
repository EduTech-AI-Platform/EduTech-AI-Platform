import { useState } from "react";
import { LoaderCircle } from "lucide-react";
import { Alert, AlertDescription } from "@/shared/components/ui/alert";
import { Button } from "@/shared/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/shared/components/ui/dialog";
import { Input } from "@/shared/components/ui/input";
import { Label } from "@/shared/components/ui/label";
import { toDateTimeInput, fromDateTimeInput } from "../../utils/assessment.utils";
import type { ReviewAllocationPreview } from "../../types/peer_review";

interface Props {
  row: ReviewAllocationPreview;
  live?: boolean;
  assessmentTitle: string;
  affectedCount?: number;
  completedCount?: number;
  initialDeadline?: string | null;
  action: "UPDATE" | "CANCEL";
  pending: boolean;
  error?: string;
  refreshing: boolean;
  onRefresh: () => void;
  onClose: () => void;
  onConfirm: (dueAt: string | null) => void;
}
export function AssignmentManagementDialogs({ row, assessmentTitle, affectedCount = 0, completedCount = 0, action, pending, error, refreshing, onRefresh, onClose, onConfirm, initialDeadline, live = false }: Props) {
  const [deadline, setDeadline] = useState(() => {
    const date = initialDeadline === undefined ? row.dueAt : initialDeadline;
    return date ? toDateTimeInput(date) : "";
  });
  const [validation, setValidation] = useState<string>();
  const blocked = row.status === "CANCELLED" || (action === "UPDATE" && affectedCount <= completedCount);
  const submit = () => {
    if (blocked) return;
    setValidation(undefined);
    if (action === "UPDATE" && deadline && (!Number.isFinite(new Date(deadline).getTime()) || new Date(deadline).getTime() <= Date.now())) { setValidation("The deadline must be in the future."); return; }
    onConfirm(action === "UPDATE" ? fromDateTimeInput(deadline) : null);
  };
  return <Dialog open onOpenChange={open => { if (!open && !pending) onClose(); }}>
    <DialogContent className={`max-h-[85vh] overflow-y-auto sm:max-w-lg ${action === "UPDATE" ? "border-blue-100 dark:border-blue-900" : ""}`} showCloseButton={!pending}>
      <DialogHeader><DialogTitle className={action === "UPDATE" ? "text-xl font-bold text-[#00288e] dark:text-blue-200" : undefined}>{action === "UPDATE" && <span aria-hidden="true" className="mr-3 inline-block size-2.5 rounded-full bg-[#1e40af]" />}{action === "UPDATE" ? "Edit deadline" : "Cancel review request"}</DialogTitle><DialogDescription>{action === "UPDATE" ? `Update the shared deadline for ${row.type} for assessment “${assessmentTitle}”. Applies to ${Math.max(0, affectedCount - completedCount)} incomplete assignments; completed reviews, rubrics and submitted results remain unchanged.` : `Cancel all assignments for ${row.type} for assessment “${assessmentTitle}”, including completed reviews. Scores and comments are retained; other review types and assessments are unaffected.`}</DialogDescription></DialogHeader>

      {action === "CANCEL" && <dl className="grid grid-cols-2 gap-3 rounded-lg bg-blue-50 p-4 text-sm dark:bg-blue-950/30"><dt className="text-muted-foreground">Review type</dt><dd className="font-semibold">{row.type}</dd><dt className="text-muted-foreground">Affected assignments</dt><dd className="font-semibold">{affectedCount}</dd><dt className="text-muted-foreground">Completed</dt><dd className="font-semibold">{completedCount}</dd></dl>}
      {action === "UPDATE" ? <div className="space-y-3"><Label className="text-[#00288e] dark:text-blue-200" htmlFor="management-deadline">New deadline (Optional)</Label><Input id="management-deadline" className="h-11 border-blue-100 bg-[#eff4ff] focus-visible:border-blue-500 focus-visible:ring-blue-500/30 dark:border-blue-900 dark:bg-blue-950/30" type="datetime-local" value={deadline} onChange={event => { setDeadline(event.target.value); setValidation(undefined); }} disabled={pending} aria-invalid={!!validation} aria-describedby={validation ? "management-deadline-error" : undefined} /><p className="text-xs text-muted-foreground">Leave blank to remove the deadline. Updates all incomplete assignments for {row.type}; other review types are unaffected.</p>{validation && <p id="management-deadline-error" className="text-xs text-destructive">{validation}</p>}</div> : <p className="rounded-lg bg-amber-50 p-3 text-sm leading-6 text-amber-950 dark:bg-amber-950/40 dark:text-amber-100">All assignments, including completed ones, will be marked Cancelled. New reviews are blocked; scores, comments and rubric snapshots remain available in history.</p>}
      {error && <Alert variant="destructive"><AlertDescription><p>{error} Your input has been preserved.</p><Button variant="outline" size="sm" disabled={pending || refreshing} onClick={onRefresh}>Reload assignments</Button></AlertDescription></Alert>}
      {blocked && <p className="text-sm text-destructive">This action is no longer available for the current assignment.</p>}
      <p className="text-xs text-muted-foreground">{live ? "Changes are saved after confirmation." : "Preview only. Changes are held in memory and are not saved to the server."}</p>
      <DialogFooter><Button variant="outline" className={action === "UPDATE" ? "border-blue-200 text-[#1e40af] hover:bg-blue-50 hover:text-blue-900 dark:border-blue-900 dark:text-blue-200 dark:hover:bg-blue-950" : undefined} onClick={onClose} disabled={pending}>Back</Button><Button variant={action === "CANCEL" ? "destructive" : "default"} className={action === "UPDATE" ? "bg-[#1e40af] text-white hover:bg-blue-900 focus-visible:ring-blue-500/40" : undefined} onClick={submit} disabled={pending || refreshing || blocked}>{pending && <LoaderCircle className="animate-spin" />}{pending ? "Processing..." : action === "UPDATE" ? "Save deadline" : "Confirm cancellation"}</Button></DialogFooter>
    </DialogContent>
  </Dialog>;
}
