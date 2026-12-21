import {
  Check,
  LockKeyhole,
  TableProperties,
  Search,
  UserRoundX,
} from "lucide-react";
import { reviewDisplayLabel } from "../../utils/review_display.utils";
import { Button } from "@/shared/components/ui/button";
import { Progress } from "@/shared/components/ui/progress";
import { Badge } from "@/shared/components/ui/badge";
import { Card, CardContent, CardHeader } from "@/shared/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/shared/components/ui/table";
import { formatAssessmentDate } from "@/features/testmanagement/utils/assessment.utils";
import type {
  ReviewAllocationPreview,
  ReviewAllocationResult,
  ReviewLearnerPreview,
} from "@/features/testmanagement/types/peer_review";

function Learner({ learner }: { learner: ReviewLearnerPreview }) {
  const name = reviewDisplayLabel(learner.name, "Name unavailable");
  return (
    <div className="flex items-center gap-2.5">
      <span
        aria-hidden="true"
        className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-indigo-100 font-semibold text-indigo-900 dark:bg-indigo-950 dark:text-indigo-200"
      >
        {name[0]}
      </span>
      <div>
        <p className="font-medium">{name}</p>
        <p className="mt-0.5 text-xs text-muted-foreground">{learner.email || "Email unavailable"}</p>
      </div>
    </div>
  );
}
export function AllocationNotice({
  result, live = false,
}: {
  result: ReviewAllocationResult;
  live?: boolean;
}) {
  return (
    <div
      role="status"
      className="space-y-3 rounded-xl border border-blue-100 bg-[#e5eeff] p-4 dark:border-blue-900 dark:bg-blue-950/50"
    >
      <p className="flex items-center gap-2 font-semibold text-blue-950 dark:text-blue-100">
        <span className="flex size-6 items-center justify-center rounded-full bg-emerald-900 text-white">
          <Check className="size-4" />
        </span>
        {live ? "Allocation complete!" : "Demo allocation complete!"}
      </p>
      <div className="flex flex-wrap gap-x-5 gap-y-2 text-sm sm:pl-8">
        <span className="font-semibold text-blue-900 dark:text-blue-200">
          Created: {result.createdCount} assignments
        </span>
        <span>Retained: {result.reusedCount} existing assignments</span>
        {result.excludedLearnersKnown !== false && <span className="text-amber-800 dark:text-amber-300">
          Excluded: {result.excludedLearners.length} students without submissions
        </span>}
      </div>
      <p className="rounded-lg border border-blue-100 bg-white/80 p-3 text-xs leading-5 text-slate-600 dark:border-blue-900 dark:bg-slate-900/70 dark:text-slate-300">
        <LockKeyhole className="mr-1.5 inline size-3.5" />
        Repeating the request preserves existing assignments, deadlines and snapshots without duplicating or overwriting results.
      </p>
    </div>
  );
}
export function AssignmentResults({ assignments, excludedLearners, search = "", onSearchChange, showCheckReview = false }: {
  showCheckReview?: boolean;
  search?: string;
  onSearchChange?: (value: string) => void;
  assignments: ReviewAllocationPreview[];
  excludedLearners: ReviewLearnerPreview[];
}) {
  return <Card className="gap-5 rounded-lg border-0 bg-background shadow-sm">
    <CardHeader className="flex flex-wrap items-center justify-between gap-3">
      <h2 className="flex items-center gap-2 text-lg font-semibold"><TableProperties className="size-5 text-[#1e40af]" />Review assignment details <Badge variant="secondary" className="font-mono text-xs font-normal">{assignments.length} assignments</Badge></h2>
      {onSearchChange && <div className="relative w-full sm:w-72"><label className="sr-only" htmlFor="assignment-search">Search assignments</label><Search className="pointer-events-none absolute left-3 top-2.5 size-4 text-muted-foreground" /><input id="assignment-search" className="h-9 w-full rounded-md border-0 bg-[#eff4ff] pl-9 pr-3 text-xs dark:bg-blue-950/30" placeholder="Search reviewer or author..." value={search} onChange={event => onSearchChange(event.target.value)} /></div>}
    </CardHeader>
    <CardContent className="space-y-4">
      {!assignments.length ? <div className="rounded-lg border border-dashed px-6 py-10 text-center"><p className="font-medium">No matching assignments</p><p className="mt-2 text-sm text-muted-foreground">Check the search term or create a review request for the selected type.</p></div> : <Table className="min-w-[1100px] text-sm">
        <TableHeader className="bg-[#eff4ff] dark:bg-blue-950/30"><TableRow className="hover:bg-transparent">
          {["Reviewer", "Author", "Questions to review", "Rubric / Version", "Deadline", "Progress", "Status", ...(showCheckReview ? ["Actions"] : [])].map(title => <TableHead key={title} className="h-16 text-xs uppercase tracking-wide">{title}</TableHead>)}
        </TableRow></TableHeader>
        <TableBody>{assignments.map(item => {
          const cancelled = item.status === "CANCELLED";
          const completed = item.status === "SUBMITTED";
          const percent = item.answerCount ? Math.round(item.reviewedAnswers / item.answerCount * 100) : 0;
          return <TableRow key={item.assignmentId} className={cancelled ? "bg-red-50/50 dark:bg-red-950/10" : ""}>
            <TableCell><Learner learner={item.reviewer} /></TableCell>
            <TableCell><Learner learner={item.author} /></TableCell>
            <TableCell><p className="text-xs">{item.answerCount} answers</p><p className="mt-1 text-xs text-muted-foreground">Essay / Coding</p></TableCell>
            <TableCell className="max-w-40"><p className="text-xs leading-5">{reviewDisplayLabel(item.rubricName, "Assessment rubric")}</p><p className="mt-1 font-mono text-xs text-muted-foreground">Version {item.versionNumber}</p></TableCell>
            <TableCell className="whitespace-nowrap text-xs tabular-nums">{item.dueAt ? formatAssessmentDate(item.dueAt) : "No deadline"}</TableCell>
            <TableCell><div className="flex items-center gap-2"><Progress className="h-1.5 w-16" aria-label="Review progress" value={percent} /><span className="text-xs tabular-nums">{item.reviewedAnswers}/{item.answerCount}</span></div></TableCell>
            <TableCell><Badge className={cancelled ? "bg-red-100 text-red-800" : completed ? "bg-emerald-100 text-emerald-800" : item.status === "OVERDUE" ? "bg-amber-100 text-amber-900" : "bg-blue-100 text-blue-900"}>{cancelled ? "Cancelled" : completed ? "Completed" : item.status === "OVERDUE" ? "Overdue" : item.reviewedAnswers > 0 ? "Reviewing" : "Not reviewed"}</Badge>{cancelled && <p className="mt-2 text-xs italic text-muted-foreground">Saved results retained</p>}</TableCell>
            {showCheckReview && <TableCell className="whitespace-nowrap">
              {item.type === "INSTRUCTOR" ? (
                !cancelled ? (
                  <Button asChild variant={completed ? "outline" : "default"} size="sm" className={completed ? undefined : "bg-[#1e40af] text-white hover:bg-blue-900"}>
                    <a href={`/peer-reviews/instructor/${encodeURIComponent(item.assignmentId)}?${new URLSearchParams({ returnTo: `/peer-reviews/assignments?${new URLSearchParams({ assessmentId: item.assessmentId, type: item.type, round: String(item.roundNumber ?? 1) })}` })}`}>
                      {completed ? "Check review" : "Grade submission"}
                    </a>
                  </Button>
                ) : (
                  <Button variant="outline" size="sm" disabled title="This review request is cancelled">Grade submission</Button>
                )
              ) : completed && !cancelled ? <Button asChild variant="outline" size="sm"><a href={`/peer-reviews/instructor/${encodeURIComponent(item.assignmentId)}?${new URLSearchParams({ returnTo: `/peer-reviews/assignments?${new URLSearchParams({ assessmentId: item.assessmentId, type: item.type, round: String(item.roundNumber ?? 1) })}` })}`}>Check review</a></Button>
                : <Button variant="outline" size="sm" disabled title={cancelled ? "This review request is cancelled" : "Available after the student submits their review"}>Check review</Button>}
            </TableCell>}
          </TableRow>;
        })}</TableBody>
      </Table>}
      <p className="flex items-start gap-2 text-xs leading-5 text-muted-foreground"><LockKeyhole className="mt-0.5 size-4 shrink-0" />Student labels are used when names are unavailable. Rubric snapshots and submitted results are retained.</p>
      {excludedLearners.length > 0 && <p className="rounded-lg bg-[#eff4ff] p-3 text-xs text-muted-foreground dark:bg-blue-950/30"><UserRoundX className="mr-2 inline size-4" />Excluded from allocation: {excludedLearners.map(item => item.name).join(", ")} — no eligible submission.</p>}
    </CardContent>
  </Card>;
}
