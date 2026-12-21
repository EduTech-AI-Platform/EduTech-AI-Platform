import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { assessmentApi } from "../../api/assessment.api";
import { inviteLinkApi } from "../../api/inviteLink.api";
import { candidateGroupApi } from "../../api/candidateGroup.api";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from "@/shared/components/ui/dialog";
import { CircleStop, CheckCircle2, Clock3, UserRound, ShieldAlert, LoaderCircle, LockKeyhole, ClipboardCheck, ListChecks } from "lucide-react";
import { Button } from "@/shared/components/ui/button";
import { usePermissions } from "@/shared/hooks/usePermissions";
import { getAssessmentErrorMessage } from "../../utils/assessment.utils";
import { AssessmentCreateReviewAction } from "./AssessmentCreateReviewAction";

export function SessionReviewActions({ assessmentId, groupId, name, phase, active = true }: {
  assessmentId: string; groupId: string; name: string; phase: string; active?: boolean;
}) {
  const { hasPermission } = usePermissions();
  const client = useQueryClient();
  const [confirming, setConfirming] = useState(false);
  const assessment = useQuery({ queryKey: ["assessment-session-review", assessmentId],
    queryFn: () => assessmentApi.getById(assessmentId), enabled: active && phase === "ENDED", retry: false });
  const people = useQuery({ queryKey: ["session-close-summary", groupId],
    queryFn: () => inviteLinkApi.participants(assessmentId,groupId), enabled: confirming, retry: false, staleTime: 0 });
  const submitted = people.data?.filter(member => member.attemptStatus === "SUBMITTED").length ?? 0;
  const inProgress = people.data?.filter(member => member.attemptStatus === "IN_PROGRESS").length ?? 0;
  const close = useMutation({
    mutationFn: () => candidateGroupApi.close(groupId),
    onSuccess: async () => {
      await Promise.all([
        client.invalidateQueries({ queryKey: ["candidate-groups"] }),
        client.invalidateQueries({ queryKey: ["candidate-hub", assessmentId] }),
        client.invalidateQueries({ queryKey: ["invite-links", assessmentId] }),
        client.invalidateQueries({ queryKey: ["assessment-review-availability", assessmentId] }),
        client.invalidateQueries({ queryKey: ["candidate-members", groupId] }),
        client.invalidateQueries({ queryKey: ["invite-link-participants"] }),
      ]);
      setConfirming(false);
      toast.success("Session closed. Saved answers have been submitted.", { position: "top-right" });
    },
  });
  const canLoadReviewActions = active && phase === "ENDED";
  const disabledReason = !active ? "This session is inactive."
    : phase !== "ENDED" ? "Close the session before creating reviews."
      : assessment.isError ? "Assessment information could not be loaded."
        : "Loading assessment information.";
  return <>
    {active && phase === "ONGOING" && hasPermission("ASSESSMENT_UPDATE") && <Button variant="outline" onClick={() => setConfirming(true)}>Close session early</Button>}
    {canLoadReviewActions && assessment.data ? <AssessmentCreateReviewAction key={groupId} assessment={assessment.data} candidateGroupId={groupId} sessionName={name} /> : <>
      <Button disabled title={disabledReason} className="bg-[#1e40af] text-white"><ClipboardCheck className="size-4" />Create review</Button>
      <Button disabled variant="outline" title={disabledReason}><ListChecks className="size-4" />Manage reviews</Button>
    </>}
    {canLoadReviewActions && assessment.isPending && <span role="status" aria-label="Loading review availability"><LoaderCircle aria-hidden="true" className="size-4 motion-safe:animate-spin" /></span>}
    {active && phase === "ENDED" && assessment.isError && <Button variant="outline" onClick={() => assessment.refetch()}>Retry review availability</Button>}
    <Dialog open={confirming} onOpenChange={open => { if (!close.isPending) { setConfirming(open); close.reset(); } }}>
      <DialogContent className="flex max-h-[90dvh] flex-col gap-0 overflow-hidden rounded-2xl p-0 sm:max-w-[580px]" showCloseButton={!close.isPending}>
        <DialogHeader className="shrink-0 border-b p-6 pr-12 text-left">
          <div className="mb-3 flex size-11 items-center justify-center rounded-xl bg-red-50 text-red-600 dark:bg-red-950/40 dark:text-red-400"><CircleStop className="size-6" /></div>
          <DialogTitle className="text-xl font-semibold">Close session early?</DialogTitle>
          <DialogDescription>End this exam session and finalize saved answers.</DialogDescription>
        </DialogHeader>
        <div className="min-h-0 space-y-5 overflow-y-auto p-6">
          <div className="space-y-1"><p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">Exam session</p><p className="break-words text-sm font-semibold">{name}</p></div>
          {people.isFetching ? <p role="status" className="flex items-center gap-2 text-sm text-muted-foreground"><LoaderCircle className="size-4 motion-safe:animate-spin" />Loading participant counts...</p>
            : people.isError ? <div role="alert" className="flex items-center justify-between gap-3 rounded-lg border border-red-200 p-3 text-sm text-red-700">Could not load participant counts.<Button variant="outline" size="sm" onClick={() => people.refetch()}>Retry</Button></div>
            : people.data && <div className="grid grid-cols-3 gap-3">
              {[{ label: "Submitted", count: submitted, icon: CheckCircle2, tone: "text-emerald-700 dark:text-emerald-400" },
                { label: "In progress", count: inProgress, icon: Clock3, tone: "text-amber-700 dark:text-amber-400" },
                { label: "Not started", count: people.data.length-submitted-inProgress, icon: UserRound, tone: "text-slate-600 dark:text-slate-300" }].map(({ label, count, icon: Icon, tone }) =>
                <div key={label} role="group" aria-label={label} className="rounded-xl border bg-muted/20 p-3 sm:p-4"><Icon aria-hidden="true" className={`mb-3 size-4 ${tone}`} /><p className="text-2xl font-semibold tabular-nums">{count}</p><p className="mt-1 text-xs text-muted-foreground">{label}</p></div>)}
            </div>}
          <div className="rounded-xl border border-amber-200 bg-amber-50/70 p-4 dark:border-amber-900 dark:bg-amber-950/20">
            <h3 className="flex items-center gap-2 text-sm font-semibold text-amber-900 dark:text-amber-200"><ShieldAlert className="size-4 shrink-0" />What happens when you close?</h3>
            <ul className="mt-3 space-y-2 pl-5 text-sm leading-5 text-muted-foreground list-disc">
              <li>Candidates cannot start or continue this session.</li>
              <li>Answers already saved will be submitted. Unsaved changes cannot be recovered.</li>
              <li>Candidates who have not started will not receive a submission.</li>
            </ul>
          </div>
          <p className="flex items-center gap-2 text-xs text-muted-foreground"><LockKeyhole className="size-3.5 shrink-0" />The session stays closed after confirmation.</p>
          {close.isError && <p role="alert" className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700 dark:bg-red-950/30 dark:text-red-300">{getAssessmentErrorMessage(close.error, "Could not close the session.")}</p>}
        </div>
        <DialogFooter className="mx-0 mb-0 shrink-0 border-t bg-muted/20 px-6 py-4">
          <Button variant="outline" disabled={close.isPending} onClick={() => { close.reset(); setConfirming(false); }}>Keep session open</Button>
          <Button variant="destructive" disabled={close.isPending || people.isFetching || people.isError || !people.data}
            onClick={() => close.mutate()}>{close.isPending ? <LoaderCircle className="size-4 motion-safe:animate-spin" /> : <CircleStop className="size-4" />}{close.isPending ? "Closing session..." : "Close session"}</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  </>;
}
