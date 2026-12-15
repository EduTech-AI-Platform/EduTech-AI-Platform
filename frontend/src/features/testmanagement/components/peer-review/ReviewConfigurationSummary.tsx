import { reviewDisplayLabel } from "../../utils/review_display.utils";
import { Clock3, ShieldCheck, ListChecks, LockKeyhole } from "lucide-react";
import { Progress } from "@/shared/components/ui/progress";
import { formatAssessmentDate } from "../../utils/assessment.utils";
import type { ReviewAllocationPreview } from "../../types/peer_review";
export function ReviewConfigurationSummary({ rows }: { rows: ReviewAllocationPreview[] }) {
  if (!rows.length) return null;
  const first = rows[0];
  const complete = rows.filter(row => row.reviewedAnswers === row.answerCount).length;
  const percent = Math.round(complete / rows.length * 100);
  const deadlines = [...new Set(rows.map(row => row.dueAt))];
  const cancelled = rows.every(row => row.status === "CANCELLED");
  const panels = [
    { title: "Rubric standard", icon: ListChecks, content: reviewDisplayLabel(first.rubricName, "Assessment rubric"), note: `Version ${first.versionNumber} · Immutable snapshot` },
    { title: "Privacy settings", icon: ShieldCheck, content: first.anonymous ? "Double-blind review" : "Not anonymous", note: first.anonymous ? "Reviewer and author identities are protected" : "SELF reviews the student's own work; PEER follows the configured policy" },
    { title: "Deadline", icon: Clock3, content: deadlines.length > 1 ? "Per assignment" : first.dueAt ? formatAssessmentDate(first.dueAt) : "No deadline", note: cancelled ? "Request closed" : "See each assignment deadline in the table" },
  ];
  return <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
    {panels.map(({ title, icon: Icon, content, note }) => <div key={title} className="flex min-w-0 flex-col gap-4 rounded-xl bg-[#eff4ff] p-5 dark:bg-blue-950/30"><p className="flex items-center justify-between gap-2 text-xs uppercase tracking-wide text-muted-foreground">{title}<Icon className="size-4 shrink-0" /></p><div className="space-y-2"><p className="text-sm font-semibold leading-6">{content}</p><p className="text-xs leading-5 text-muted-foreground">{note}</p></div></div>)}
    <div className="space-y-4 rounded-xl bg-[#eff4ff] p-5 dark:bg-blue-950/30"><p className="flex justify-between text-xs uppercase tracking-wide text-muted-foreground">Review progress<LockKeyhole className="size-4" /></p><p className="text-sm font-semibold leading-6">{complete}/{rows.length} assignments completed</p><Progress value={percent} aria-label="Request progress" /><p className="text-xs text-muted-foreground">{percent}% · {rows.filter(row => row.status === "CANCELLED").length} cancelled</p></div>
  </div>;
}
