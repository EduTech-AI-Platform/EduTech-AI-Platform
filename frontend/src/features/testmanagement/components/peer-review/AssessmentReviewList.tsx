import { useState } from "react";
import { Button } from "@/shared/components/ui/button";
import { latestReviewRounds } from "../../utils/review_display.utils";
import { ChevronLeft, ChevronRight, ArrowRight, BookOpen, CheckCircle2, Clock3, MinusCircle, Users, XCircle } from "lucide-react";
import { Badge } from "@/shared/components/ui/badge";
import { Progress } from "@/shared/components/ui/progress";
import type { ReviewAssignmentOptions } from "../../types/peer_review";

type ReviewCardStatus = "CANCELLED" | "COMPLETED" | "IN_PROGRESS" | "NOT_CONFIGURED";
const statusAppearance = {
  CANCELLED: { Icon: XCircle, style: "border-red-200 bg-red-100 text-red-800 dark:border-red-800 dark:bg-red-950 dark:text-red-200" },
  COMPLETED: { Icon: CheckCircle2, style: "border-emerald-200 bg-emerald-100 text-emerald-800 dark:border-emerald-800 dark:bg-emerald-950 dark:text-emerald-200" },
  IN_PROGRESS: { Icon: Clock3, style: "border-blue-200 bg-blue-100 text-blue-800 dark:border-blue-800 dark:bg-blue-950 dark:text-blue-200" },
  NOT_CONFIGURED: { Icon: MinusCircle, style: "border-slate-200 bg-slate-100 text-slate-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300" },
};
function ReviewStatusBadge({ status, children }: { status: ReviewCardStatus; children: React.ReactNode }) {
  const { Icon, style } = statusAppearance[status];
  return <Badge variant="outline" className={`gap-1.5 px-2.5 py-1 font-semibold ${style}`}><Icon aria-hidden="true" className="size-3.5 shrink-0" />{children}</Badge>;
}

export function AssessmentReviewList({ options, search, onOpen }: { options: ReviewAssignmentOptions; search: string; onOpen: (id: string) => void }) {
  const assessments = options.assessments.filter(item => (options.assignments[item.id]?.length ?? 0) > 0 && item.title.toLocaleLowerCase().includes(search.trim().toLocaleLowerCase()));
  const [pagination, setPagination] = useState({ search, page: 1 });
  if (pagination.search !== search) setPagination({ search, page: 1 });
  const pageSize = 5;
  const pageCount = Math.max(1, Math.ceil(assessments.length / pageSize));
  const page = pagination.search === search ? Math.min(pagination.page, pageCount) : 1;
  const start = (page - 1) * pageSize;
  const visible = assessments.slice(start, start + pageSize);
  return <div className="space-y-4">
    {visible.map(assessment => {
      const rows = latestReviewRounds(options.assignments[assessment.id]);
      const completed = rows.filter(row => row.reviewedAnswers === row.answerCount).length;
      const cancelled = rows.every(row => row.status === "CANCELLED");
      const percent = Math.round(completed / rows.length * 100);
      return <button key={assessment.id} className="grid w-full min-w-0 gap-6 rounded-xl border border-transparent bg-[#eff4ff] p-5 text-left transition hover:border-blue-400 focus-visible:outline-2 focus-visible:outline-blue-600 dark:bg-blue-950/30 lg:grid-cols-[minmax(0,2fr)_minmax(240px,1fr)] sm:p-6" onClick={() => onOpen(assessment.id)}>
        <div className="min-w-0 space-y-3">
          <div className="flex flex-wrap gap-2">{[...new Set(rows.map(row => row.type))].map(type => <Badge key={type} className={type === "SELF" ? "bg-indigo-100 text-indigo-800" : type === "INSTRUCTOR" ? "bg-emerald-100 text-emerald-800" : "bg-blue-100 text-blue-900"}>{type} — {type === "SELF" ? "Self-assessment" : type === "INSTRUCTOR" ? "Instructor grading" : "Peer review"}</Badge>)}</div>
          <h3 className="text-lg font-semibold leading-7 text-slate-900 dark:text-slate-100">{assessment.title}</h3>
          <p className="flex items-center gap-2 text-xs text-muted-foreground"><BookOpen className="size-4 shrink-0" />View the rubric and deadline for each review type in details</p>
          <div className="flex flex-wrap items-center gap-3 text-sm"><span className="inline-flex items-center gap-2 font-medium"><Users className="size-4 text-blue-800" />{rows.length} assignments</span><ReviewStatusBadge status={cancelled ? "CANCELLED" : completed === rows.length ? "COMPLETED" : "IN_PROGRESS"}>{cancelled ? "Cancelled" : completed === rows.length ? "Completed" : "In progress"}</ReviewStatusBadge></div>
          <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted-foreground">{(["SELF", "PEER", "INSTRUCTOR"] as const).map(type => {
            const items = rows.filter(row => row.type === type);
            const done = items.filter(row => row.reviewedAnswers === row.answerCount).length;
            const allCancelled = items.length > 0 && items.every(row => row.status === "CANCELLED");
            const status: ReviewCardStatus = !items.length ? "NOT_CONFIGURED" : allCancelled ? "CANCELLED" : done === items.length ? "COMPLETED" : "IN_PROGRESS";
            return <span key={type} className="inline-flex flex-wrap items-center gap-2"><span className="font-medium text-slate-600 dark:text-slate-300">{type}:</span>{items.length > 0 && <span>{items.length} assignments</span>}<ReviewStatusBadge status={status}>{items.length ? allCancelled ? "All cancelled" : `${done} completed` : "Not configured"}</ReviewStatusBadge></span>;
          })}</div>
        </div>
        <div className="flex flex-col justify-center gap-3">
          <div className="flex justify-between gap-3 text-xs"><span className="text-muted-foreground">Review progress</span><strong>{completed}/{rows.length} ({percent}%)</strong></div>
          <Progress aria-label={`Progress ${assessment.title}`} value={percent} />
          <p className="text-right text-xs text-muted-foreground">{cancelled ? "Results retained · New round available" : `Completed ${completed}/${rows.length} assignments`}</p>
          <span className="mt-2 inline-flex items-center justify-center gap-2 rounded-md bg-white px-4 py-2 text-sm font-medium text-blue-800 shadow-sm dark:bg-slate-900 dark:text-blue-200">View details <ArrowRight className="size-4" /></span>
        </div>
      </button>;
    })}
    {assessments.length > 0 && <nav aria-label="Assessment pagination" className="flex flex-wrap items-center justify-between gap-3 border-t pt-4">
      <p className="text-xs text-muted-foreground" aria-live="polite">Showing {start + 1}–{Math.min(start + pageSize, assessments.length)} of {assessments.length} assessments</p>
      <div className="flex items-center gap-3">
        <Button type="button" variant="outline" size="sm" aria-label="Previous assessment page" disabled={page === 1} onClick={() => setPagination({ search, page: page - 1 })}><ChevronLeft className="size-4" />Previous</Button>
        <span className="text-xs tabular-nums">Page {page} of {pageCount}</span>
        <Button type="button" variant="outline" size="sm" aria-label="Next assessment page" disabled={page === pageCount} onClick={() => setPagination({ search, page: page + 1 })}>Next<ChevronRight className="size-4" /></Button>
      </div>
    </nav>}
    {!assessments.length && <div className="rounded-xl border border-dashed p-10 text-center"><CheckCircle2 className="mx-auto mb-3 size-8 text-muted-foreground" /><p className="text-muted-foreground">No matching assessments. Select Create review to choose an assessment.</p></div>}
  </div>;
}
