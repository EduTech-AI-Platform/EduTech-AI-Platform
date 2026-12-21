import { useState } from "react";
import { LoaderCircle } from "lucide-react";
import { Alert, AlertDescription } from "@/shared/components/ui/alert";
import { Button } from "@/shared/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/shared/components/ui/dialog";
import { Input } from "@/shared/components/ui/input";
import { Label } from "@/shared/components/ui/label";
import { toDateTimeInput, fromDateTimeInput } from "../../utils/assessment.utils";
import { reviewDateTimeMinimum, validateReviewSchedule } from "../../utils/review_schedule.utils";
import type { ReviewAllocationPreview } from "../../types/peer_review";

interface Props {
  row: ReviewAllocationPreview;
  live?: boolean;
  assessmentTitle: string;
  affectedCount?: number;
  completedCount?: number;
  initialOpening?: string | null;
  initialDeadline?: string | null;
  action: "UPDATE" | "CANCEL";
  pending: boolean;
  error?: string;
  refreshing: boolean;
  onRefresh: () => void;
  onClose: () => void;
  onConfirm: (dueAt: string | null, opensAt?: string | null) => void;
}
export function AssignmentManagementDialogs({ row, assessmentTitle, affectedCount = 0, completedCount = 0, action, pending, error, refreshing, onRefresh, onClose, onConfirm, initialDeadline, initialOpening, live = false }: Props) {
  const savedOpening = initialOpening === undefined ? row.opensAt : initialOpening;
  const originalOpening = savedOpening ? toDateTimeInput(savedOpening) : "";
  const [opening, setOpening] = useState(originalOpening);
  const [deadline, setDeadline] = useState(() => {
    const date = initialDeadline === undefined ? row.dueAt : initialDeadline;
    return date ? toDateTimeInput(date) : "";
  });
  const [validation, setValidation] = useState<string>();
  const scheduleErrors = validateReviewSchedule(opening, deadline, originalOpening);
  const blocked = row.status === "CANCELLED" || (action === "UPDATE" && affectedCount <= completedCount);
  const submit = () => {
    if (blocked) return;
    setValidation(undefined);
    const errors = validateReviewSchedule(opening, deadline, originalOpening);
    if (action === "UPDATE" && (errors.openingError || errors.deadlineError)) { setValidation(errors.openingError ?? errors.deadlineError); return; }
    onConfirm(action === "UPDATE" ? fromDateTimeInput(deadline) : null, action === "UPDATE" ? fromDateTimeInput(opening) : undefined);
  };
  return <Dialog open onOpenChange={open => { if (!open && !pending) onClose(); }}>
    <DialogContent aria-describedby={action === "CANCEL" ? "review-cancellation-description" : undefined} className={`max-h-[85vh] overflow-y-auto sm:max-w-lg ${action === "UPDATE" ? "border-blue-100 dark:border-blue-900" : ""}`} showCloseButton={!pending}>
      <DialogHeader><DialogTitle className={action === "UPDATE" ? "text-xl font-bold text-[#00288e] dark:text-blue-200" : undefined}>{action === "UPDATE" && <span aria-hidden="true" className="mr-3 inline-block size-2.5 rounded-full bg-[#1e40af]" />}{action === "UPDATE" ? "Edit schedule" : "Cancel review request"}</DialogTitle>{action === "CANCEL" && <DialogDescription id="review-cancellation-description">{`Cancel all assignments for ${row.type} for assessment “${assessmentTitle}”, including completed reviews. Scores and comments are retained; other review types and assessments are unaffected.`}</DialogDescription>}</DialogHeader>

      {action === "CANCEL" && <dl className="grid grid-cols-2 gap-3 rounded-lg bg-blue-50 p-4 text-sm dark:bg-blue-950/30"><dt className="text-muted-foreground">Review type</dt><dd className="font-semibold">{row.type}</dd><dt className="text-muted-foreground">Affected assignments</dt><dd className="font-semibold">{affectedCount}</dd><dt className="text-muted-foreground">Completed</dt><dd className="font-semibold">{completedCount}</dd></dl>}
      {action === "UPDATE" ? <form id="review-management-schedule" className="space-y-4" onSubmit={event => { event.preventDefault(); submit(); }}>
        <div className="space-y-2"><Label className="text-[#00288e] dark:text-blue-200" htmlFor="management-opening">Opening date (Optional)</Label>
          <Input id="management-opening" className="h-11 border-blue-100 bg-[#eff4ff] dark:border-blue-900 dark:bg-blue-950/30" type="datetime-local" value={opening} min={opening === originalOpening && opening ? opening : reviewDateTimeMinimum()} max="9999-12-31T23:59" onChange={event => { setOpening(event.target.value); setValidation(undefined); }} disabled={pending} aria-invalid={!!scheduleErrors.openingError} aria-describedby={scheduleErrors.openingError ? "management-opening-error" : undefined} />
          {scheduleErrors.openingError && <p id="management-opening-error" className="text-xs text-destructive">{scheduleErrors.openingError}</p>}
          <p className="text-xs text-muted-foreground">Leave blank to open immediately.</p>
        </div>
        <div className="space-y-2"><Label className="text-[#00288e] dark:text-blue-200" htmlFor="management-deadline">End date (Optional)</Label><Input id="management-deadline" className="h-11 border-blue-100 bg-[#eff4ff] focus-visible:border-blue-500 focus-visible:ring-blue-500/30 dark:border-blue-900 dark:bg-blue-950/30" type="datetime-local" value={deadline} min={reviewDateTimeMinimum(opening)} max="9999-12-31T23:59" onChange={event => { setDeadline(event.target.value); setValidation(undefined); }} disabled={pending} aria-invalid={!!scheduleErrors.deadlineError} aria-describedby={scheduleErrors.deadlineError ? "management-deadline-error" : undefined} /><p className="text-xs text-muted-foreground">Leave blank to remove the deadline. Updates all incomplete assignments for {row.type}; other review types are unaffected.</p>{scheduleErrors.deadlineError && <p id="management-deadline-error" className="text-xs text-destructive">{scheduleErrors.deadlineError}</p>}</div>{validation && !scheduleErrors.openingError && !scheduleErrors.deadlineError && <p role="alert" className="text-xs text-destructive">{validation}</p>}</form> : <p className="rounded-lg bg-amber-50 p-3 text-sm leading-6 text-amber-950 dark:bg-amber-950/40 dark:text-amber-100">All assignments, including completed ones, will be marked Cancelled. New reviews are blocked; scores, comments and rubric snapshots remain available in history.</p>}
      {error && <Alert variant="destructive"><AlertDescription><p>{error} Your input has been preserved.</p><Button variant="outline" size="sm" disabled={pending || refreshing} onClick={onRefresh}>Reload assignments</Button></AlertDescription></Alert>}
      {blocked && <p className="text-sm text-destructive">This action is no longer available for the current assignment.</p>}
      <p className="text-xs text-muted-foreground">{live ? "Changes are saved after confirmation." : "Preview only. Changes are held in memory and are not saved to the server."}</p>
      <DialogFooter><Button variant="outline" className={action === "UPDATE" ? "border-blue-200 text-[#1e40af] hover:bg-blue-50 hover:text-blue-900 dark:border-blue-900 dark:text-blue-200 dark:hover:bg-blue-950" : undefined} onClick={onClose} disabled={pending}>Back</Button><Button type={action === "UPDATE" ? "submit" : "button"} form={action === "UPDATE" ? "review-management-schedule" : undefined} variant={action === "CANCEL" ? "destructive" : "default"} className={action === "UPDATE" ? "bg-[#1e40af] text-white hover:bg-blue-900 focus-visible:ring-blue-500/40" : undefined} onClick={action === "CANCEL" ? submit : undefined} disabled={pending || refreshing || blocked}>{pending && <LoaderCircle className="animate-spin" />}{pending ? "Processing..." : action === "UPDATE" ? "Save schedule" : "Confirm cancellation"}</Button></DialogFooter>
    </DialogContent>
  </Dialog>;
}
