import { ArrowRight, BookOpen, CheckCircle2, Users } from "lucide-react";
import { Badge } from "@/shared/components/ui/badge";
import { Progress } from "@/shared/components/ui/progress";
import type { ReviewAssignmentOptions } from "../../types/peer_review";

export function AssessmentReviewList({ options, search, onOpen }: { options: ReviewAssignmentOptions; search: string; onOpen: (id: string) => void }) {
  const assessments = options.assessments.filter(item => (options.assignments[item.id]?.length ?? 0) > 0 && item.title.toLocaleLowerCase().includes(search.trim().toLocaleLowerCase()));
  return <div className="space-y-4">
    {assessments.map(assessment => {
      const rows = options.assignments[assessment.id];
      const completed = rows.filter(row => row.reviewedAnswers === row.answerCount).length;
      const cancelled = rows.every(row => row.status === "CANCELLED");
      const percent = Math.round(completed / rows.length * 100);
      return <button key={assessment.id} className="grid w-full min-w-0 gap-6 rounded-xl border border-transparent bg-[#eff4ff] p-5 text-left transition hover:border-blue-400 focus-visible:outline-2 focus-visible:outline-blue-600 dark:bg-blue-950/30 lg:grid-cols-[minmax(0,2fr)_minmax(240px,1fr)] sm:p-6" onClick={() => onOpen(assessment.id)}>
        <div className="min-w-0 space-y-3">
          <div className="flex flex-wrap gap-2">{[...new Set(rows.map(row => row.type))].map(type => <Badge key={type} className={type === "SELF" ? "bg-indigo-100 text-indigo-800" : "bg-blue-100 text-blue-900"}>{type} — {type === "SELF" ? "Self-assessment" : "Peer review"}</Badge>)}</div>
          <h3 className="text-lg font-semibold leading-7 text-slate-900 dark:text-slate-100">{assessment.title}</h3>
          <p className="flex items-center gap-2 text-xs text-muted-foreground"><BookOpen className="size-4 shrink-0" />View the rubric and deadline for each review type in details</p>
          <div className="flex flex-wrap items-center gap-3 text-sm"><span className="inline-flex items-center gap-2 font-medium"><Users className="size-4 text-blue-800" />{rows.length} assignments</span><Badge variant="outline">{cancelled ? "Cancelled" : completed === rows.length ? "Completed" : "In progress"}</Badge></div>
          <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted-foreground">{(["SELF", "PEER"] as const).map(type => {
            const items = rows.filter(row => row.type === type);
            return <span key={type}>{type}: {items.length ? `${items.length} assignments · ${items.every(row => row.status === "CANCELLED") ? "All cancelled" : `${items.filter(row => row.reviewedAnswers === row.answerCount).length} completed`}` : "Not configured"}</span>;
          })}</div>
        </div>
        <div className="flex flex-col justify-center gap-3">
          <div className="flex justify-between gap-3 text-xs"><span className="text-muted-foreground">Review progress</span><strong>{completed}/{rows.length} ({percent}%)</strong></div>
          <Progress aria-label={`Progress ${assessment.title}`} value={percent} />
          <p className="text-right text-xs text-muted-foreground">{cancelled ? "Results retained · New reviews closed" : `Completed ${completed}/${rows.length} assignments`}</p>
          <span className="mt-2 inline-flex items-center justify-center gap-2 rounded-md bg-white px-4 py-2 text-sm font-medium text-blue-800 shadow-sm dark:bg-slate-900 dark:text-blue-200">View details <ArrowRight className="size-4" /></span>
        </div>
      </button>;
    })}
    {!assessments.length && <div className="rounded-xl border border-dashed p-10 text-center"><CheckCircle2 className="mx-auto mb-3 size-8 text-muted-foreground" /><p className="text-muted-foreground">No matching assessments. Select Create review to choose an assessment.</p></div>}
  </div>;
}
