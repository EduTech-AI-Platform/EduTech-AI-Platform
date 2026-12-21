import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Clock3, History, ListChecks, Printer, UserRound } from "lucide-react";
import { Button } from "@/shared/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@/shared/components/ui/dialog";
import {
  createPendingReviewHttpGateway, formatMs, type InterviewReport, type InterviewStatus, type InterviewSubject, type PendingReviewPage,
} from "../api/interview_http.api";

const statusName: Record<InterviewStatus, string> = {
  PRACTICE_COMPLETED: "Practice completed", INVITED: "Invited", READY: "Ready", IN_PROGRESS: "In progress", REPORTING: "Grading",
  REPORT_FAILED: "Grading failed", PENDING_REVIEW: "Waiting for review", APPROVED: "Approved", REJECTED: "Rejected",
  EXPIRED: "Expired", CANCELLED: "Cancelled", ABANDONED: "Abandoned", FAILED: "Failed",
};
const day = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", year: "numeric" });

function PendingList({ sessionId, dirty, onDiscard }: { sessionId: string; dirty: boolean; onDiscard?: () => void }) {
  const navigate = useNavigate();
  const [page, setPage] = useState(0);
  const [result, setResult] = useState<PendingReviewPage>();
  const [failed, setFailed] = useState(false);
  const [target, setTarget] = useState<string>();
  useEffect(() => {
    let cancelled = false;
    createPendingReviewHttpGateway().listPending(page, 10).then(
      data => { if (!cancelled) setResult(data); },
      () => { if (!cancelled) setFailed(true); },
    );
    return () => { cancelled = true; };
  }, [page]);

  if (failed) return <p role="alert">Unable to load reviews. Reopen to try again.</p>;
  if (!result || result.number !== page) return <p role="status">Loading reviews…</p>;
  if (target) return <>
    <p>Switching reports will discard your unsaved changes.</p>
    <div className="flex flex-wrap justify-end gap-2">
      <Button variant="outline" onClick={() => setTarget(undefined)}>Back</Button>
      <Button variant="destructive" onClick={() => { onDiscard?.(); navigate(target); }}>Discard and switch</Button>
    </div>
  </>;
  return <>
    <ul className="max-h-[55dvh] divide-y overflow-auto">
      {result.content.map(item => {
        const path = `/interviews/${item.sessionId}/report`;
        return <li key={item.sessionId}>
          <button type="button" disabled={item.sessionId === sessionId} className="w-full rounded-md px-2 py-3 text-left break-words hover:bg-accent disabled:text-muted-foreground"
            onClick={() => dirty ? setTarget(path) : navigate(path)}>
            {item.candidateName || item.candidateEmail || "Unnamed candidate"}{item.sessionId === sessionId && " · Current"}
          </button>
        </li>;
      })}
    </ul>
    {!result.content.length && <p>No pending reviews.</p>}
    {(page > 0 || result.totalPages > 1) && <div className="flex items-center justify-between text-sm">
      <Button variant="outline" disabled={!page} onClick={() => setPage(page - 1)}>Previous</Button>
      Page {page + 1}
      <Button variant="outline" disabled={page + 1 >= result.totalPages} onClick={() => setPage(page + 1)}>Next</Button>
    </div>}
  </>;
}

interface Props {
  report: InterviewReport;
  subject?: InterviewSubject;
  actions: React.ReactNode;
  dirty: boolean;
  onDiscard?: () => void;
}

export function ReportHeader({ report, subject, actions, dirty, onDiscard }: Props) {
  const name = subject?.candidateName?.trim();
  const initials = name?.split(/\s+/).filter(word=>/[\p{L}\p{N}]/u.test(word)).slice(-2).map(word => word[0]).join("").toUpperCase();
  const meta = [subject?.position, subject?.startedAt && day.format(new Date(subject.startedAt))].filter(Boolean).join(" · ");
  // endedAt reflects the review decision. Use recording timestamps, or the last known transcript segment.
  const duration = report.media?.reduce((max, track) => track.durationMs ? Math.max(max, track.durationMs + (track.offsetMs ?? 0)) : max, 0)
    || report.transcript?.reduce((max, turn) => Math.max(max, turn.endMs), 0);
  const tone = report.status === "PENDING_REVIEW" ? "bg-amber-50 text-amber-900"
    : report.status === "APPROVED" ? "bg-emerald-50 text-emerald-900"
    : ["REJECTED", "REPORT_FAILED", "FAILED"].includes(report.status) ? "bg-red-50 text-red-900" : "bg-muted text-foreground";

  return <header className="flex min-w-0 flex-wrap items-center justify-between gap-4 p-4 sm:p-5">
    <div className="flex min-w-0 items-center gap-3">
      <div aria-hidden="true" className="grid size-11 shrink-0 place-items-center rounded-full bg-blue-100 font-bold text-blue-800 sm:size-14 sm:text-lg">{initials || <UserRound />}</div>
      <div className="min-w-0 space-y-1.5">
        <div className="flex flex-wrap items-center gap-2">
          <h1 className="min-w-0 text-xl font-bold tracking-tight break-words sm:text-2xl">{name || "Interview report"}</h1>
          <span className={`rounded-full px-2.5 py-1 text-xs font-semibold ${tone}`}>{statusName[report.status]}</span>
          {report.status === "APPROVED" && report.autoApproved && <span className="rounded-full bg-violet-50 px-2.5 py-1 text-xs font-semibold text-violet-800">Approved automatically</span>}
        </div>
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground sm:text-sm">
          {meta && <span className="min-w-0 break-words">{meta}</span>}
          {report.owner && !!duration && <span className="inline-flex items-center gap-1 tabular-nums"><Clock3 className="size-3.5" />{formatMs(duration)}</span>}
          {report.owner && report.model && <span className="min-w-0 break-words">{report.model}</span>}
        </div>
      </div>
    </div>
    <div className="flex min-w-0 flex-wrap items-center gap-2 print:hidden">
      {report.owner && <>
        <Dialog>
          <DialogTrigger asChild><Button variant="outline" size="sm" aria-label="Status history"><History />Status<span className="hidden sm:inline">history</span></Button></DialogTrigger>
          <DialogContent>
            <DialogHeader><DialogTitle>Status history</DialogTitle><DialogDescription>Status changes for this interview.</DialogDescription></DialogHeader>
            {subject?.history?.length ? <ol className="max-h-[60dvh] divide-y overflow-auto">
              {subject.history.map(event => <li key={event.sequenceNumber} className="space-y-1 py-3 text-sm">
                <p className="font-semibold">{statusName[event.toStatus]}</p>
                <time className="text-xs text-muted-foreground" dateTime={event.changedAt}>{new Date(event.changedAt).toLocaleString("en-GB")}</time>
                {event.reason && <p className="break-words">{event.reason}</p>}
              </li>)}
            </ol> : <p>No status history yet.</p>}
          </DialogContent>
        </Dialog>
        <Dialog>
          <DialogTrigger asChild><Button variant="outline" size="sm" aria-label="Pending reviews"><ListChecks /><span className="hidden sm:inline">Pending reviews</span><span className="sm:hidden">Reviews</span></Button></DialogTrigger>
          <DialogContent>
            <DialogHeader><DialogTitle>Pending reviews</DialogTitle><DialogDescription>Select a candidate to open their report.</DialogDescription></DialogHeader>
            <PendingList sessionId={report.sessionId} dirty={dirty} onDiscard={onDiscard} />
          </DialogContent>
        </Dialog>
      </>}
      <Button variant="outline" size="icon" aria-label="Print report" title="Print report" onClick={() => window.print()}><Printer /></Button>
      {actions}
    </div>
  </header>;
}
