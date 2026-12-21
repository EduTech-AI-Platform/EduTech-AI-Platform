import { useEffect, useState } from "react";
import { ArrowRight, CheckCircle2, Clock3, Eye, FileText, History, UserRound, Users, XCircle } from "lucide-react";
import { Badge } from "@/shared/components/ui/badge";
import { Button } from "@/shared/components/ui/button";
import { Card, CardContent } from "@/shared/components/ui/card";
import { Progress } from "@/shared/components/ui/progress";
import { formatReviewDeadline, reviewDisplayLabel } from "../../utils/review_display.utils";
import type { AssignedReviewPreview } from "../../types/assigned_review";

export function AssignedReviewCard({ assignment, onOpen }: {
  assignment: AssignedReviewPreview; onOpen: () => void;
}) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => { const timer = window.setInterval(() => setNow(Date.now()), 60_000); return () => window.clearInterval(timer); }, []);
  const cancelled = assignment.status === "CANCELLED";
  const complete = assignment.status === "SUBMITTED";
  const overdue = !complete && !cancelled && !!assignment.dueAt && new Date(assignment.dueAt).getTime() < now;
  const type = assignment.type ?? "PEER";
  const status = cancelled ? "Request cancelled" : complete ? "Review submitted" : overdue ? "Overdue" : assignment.status === "PARTIALLY_SUBMITTED" ? "In progress" : "Not reviewed";
  const percent = assignment.answers.length ? Math.round(assignment.reviewedAnswers / assignment.answers.length * 100) : 0;
  return <Card className={`review-stitch-assignment rounded-lg border-0 bg-background py-6 shadow-sm ${cancelled ? "bg-white/70 dark:bg-slate-900/60" : ""}`}>
    <CardContent className="space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex flex-wrap gap-1.5">
          <Badge className={type === "PEER" ? "gap-1 rounded-full px-2.5 py-1 text-[11px] bg-[#e3dfff] text-[#372abf] dark:bg-indigo-950 dark:text-indigo-200" : "gap-1 rounded-full px-2.5 py-1 text-[11px] bg-blue-100 text-[#00288e] dark:bg-blue-950 dark:text-blue-200"}>{type === "PEER" ? <Users className="size-3" /> : <UserRound className="size-3" />}{type} · {type === "INSTRUCTOR" ? "Instructor grading" : type === "PEER" ? "Peer review" : "Self-assessment"}</Badge>
        </div>
        <Badge className={`gap-1 rounded-full px-3 py-1 text-xs ${cancelled || overdue ? "bg-red-100 text-red-700 dark:bg-red-950 dark:text-red-200" : complete ? "bg-emerald-50 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-200" : "bg-[#c3c0ff] text-[#372abf] dark:bg-indigo-950 dark:text-indigo-200"}`}>{cancelled ? <XCircle className="size-3" /> : complete ? <CheckCircle2 className="size-3" /> : <Clock3 className="size-3" />}{status}</Badge>
      </div>
      <div className="flex flex-col items-stretch justify-between gap-4 lg:flex-row lg:items-center">
        <div className="min-w-0 flex-1 space-y-2">
          <h3 className={`text-lg font-semibold leading-7 tracking-tight ${cancelled ? "text-muted-foreground line-through" : ""}`}>{assignment.assessmentTitle}</h3>
          <div className="flex flex-wrap gap-x-4 gap-y-2 text-xs text-muted-foreground"><span className="inline-flex items-center gap-1.5"><UserRound className="size-3.5" />{type === "SELF" ? "Submission: Your work" : `Author: ${reviewDisplayLabel(assignment.authorDisplayName, "Assigned author")}`}{assignment.anonymous && " (Anonymous)"}</span><span className="inline-flex items-center gap-1.5"><FileText className="size-3.5" />{assignment.answers.length} questions · {assignment.answers.some(answer => answer.type === "ESSAY") && "Essay"}{assignment.answers.some(answer => answer.type === "ESSAY") && assignment.answers.some(answer => answer.type === "CODING") && " / "}{assignment.answers.some(answer => answer.type === "CODING") && "Coding"}</span></div>
        </div>
        {cancelled ? <p className="flex items-start gap-2 rounded-md bg-[#eff4ff] p-3 text-xs leading-5 text-muted-foreground dark:bg-blue-950/30"><XCircle className="mt-0.5 size-4 shrink-0 text-red-600" />This request has been cancelled. No further review is required; submitted results are retained.</p> : <div className="shrink-0 space-y-2 rounded-md bg-[#eff4ff] p-2 dark:bg-blue-950/30 lg:min-w-[240px]"><div className="flex justify-between gap-3 text-xs"><span>Rubric progress</span><strong className={complete ? "text-emerald-800 dark:text-emerald-300" : "text-indigo-700 dark:text-indigo-300"}>{percent}% ({assignment.reviewedAnswers}/{assignment.answers.length} questions)</strong></div><Progress aria-label={`Progress ${assignment.assessmentTitle}`} value={percent} className={`h-2 bg-[#e5eeff] ${complete ? "[&>div]:bg-emerald-500" : "[&>div]:bg-indigo-500"}`} /></div>}
      </div>
      <div className="flex flex-wrap items-center justify-between gap-4 pt-1">
        <p className={`flex items-center gap-2 text-xs ${overdue ? "text-red-700 dark:text-red-300" : "text-muted-foreground"}`}>{cancelled ? <History className="size-4" /> : <Clock3 className="size-4" />}{cancelled ? `Reviewed ${assignment.reviewedAnswers}/${assignment.answers.length} questions · History only` : assignment.dueAt ? `Deadline: ${formatReviewDeadline(assignment.dueAt)}` : "No deadline"}{complete && <Badge variant="secondary" className="text-[10px]">Results saved</Badge>}</p>
        <div className="flex flex-wrap gap-2">
          <Button onClick={onOpen} variant={complete || overdue || cancelled ? "ghost" : "default"} className={complete || overdue || cancelled ? "text-[#00288e] dark:text-blue-200" : "bg-[#1e40af] text-white hover:bg-blue-900 flex-row-reverse"}>{cancelled ? <History /> : complete ? <Eye /> : <ArrowRight />}{cancelled ? "View history" : complete ? "View review" : overdue ? "View assignment" : assignment.status === "PARTIALLY_SUBMITTED" ? "Continue review" : "Start review"}</Button>
        </div>
      </div>
    </CardContent>
  </Card>;
}
