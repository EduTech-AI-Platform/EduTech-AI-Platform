import type { CandidateAssessmentOverviewDTO } from "@/features/testmanagement/types/candidateOverview";
import {
  durationText,
  progressShares,
  questionSummary,
  relativeTime,
} from "@/features/testmanagement/utils/candidateOverview.utils";
import { Badge } from "@/shared/components/ui/badge";
import { Button } from "@/shared/components/ui/button";
import { Card } from "@/shared/components/ui/card";
import { ArrowUpRight, ClipboardList, Clock3, Link2, Users } from "lucide-react";

function Progress({ item }: { item: CandidateAssessmentOverviewDTO }) {
  const shares = progressShares(item);
  const label = `${item.submitted} submitted, ${item.inProgress} in progress, ${Math.max(0, item.joined - item.submitted - item.inProgress)} not started`;
  return (
    <div className="space-y-2">
      <div role="img" aria-label={label} className="flex h-2 w-full overflow-hidden rounded-full bg-slate-100">
        <div className="h-full bg-emerald-600 transition-[width]" style={{ width: shares.submitted + "%" }} />
        <div className="h-full bg-emerald-300 transition-[width]" style={{ width: shares.inProgress + "%" }} />
      </div>
      <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 text-xs">
        <span className="font-medium text-slate-700">{item.submitted} submitted</span>
        <span className="text-muted-foreground">{item.inProgress} in progress</span>
        <span className="text-muted-foreground">{Math.max(0, item.joined - item.submitted - item.inProgress)} not started</span>
      </div>
    </div>
  );
}

function Metric({ icon: Icon, label, value }: { icon: typeof Users; label: string; value: string | number }) {
  return (
    <div className="flex min-w-0 items-center gap-2.5 rounded-lg bg-slate-50 px-3 py-2.5">
      <Icon className="h-4 w-4 shrink-0 text-slate-400" />
      <div className="min-w-0">
        <p className="text-[11px] leading-4 text-muted-foreground">{label}</p>
        <p className="truncate text-sm font-semibold tabular-nums text-slate-800">{value}</p>
      </div>
    </div>
  );
}

function AssessmentCard({
  item,
  nowMs,
  onOpen,
}: {
  item: CandidateAssessmentOverviewDTO;
  nowMs: number;
  onOpen: (item: CandidateAssessmentOverviewDTO) => void;
}) {
  const duration = durationText(item.durationMinutes);
  return (
    <Card className="gap-0 overflow-hidden p-0 transition-colors hover:border-slate-300">
      <div className="space-y-5 p-5 sm:p-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="flex min-w-0 items-start gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-muted text-muted-foreground"><ClipboardList className="h-5 w-5" /></div>
            <div className="min-w-0 space-y-1">
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="truncate text-base font-semibold tracking-tight text-slate-900">{item.title}</h2>
                {item.versionNumber ? <Badge variant="outline" className="bg-white">v{item.versionNumber}</Badge> : null}
                {item.status === "CLOSED" && <Badge variant="secondary">Closed</Badge>}
              </div>
              <p className="text-sm text-muted-foreground">{questionSummary(item)}{duration ? " · " + duration : ""}</p>
            </div>
          </div>
          <Button variant="outline" size="sm" className="shrink-0" onClick={() => onOpen(item)}>
            Open links <ArrowUpRight className="ml-1 h-4 w-4" />
          </Button>
        </div>

        <div className="grid gap-2 sm:grid-cols-3">
          <Metric icon={Users} label="Candidates joined" value={item.joined} />
          <Metric icon={Link2} label="Active links" value={`${item.activeLinks} / ${item.links}`} />
          <Metric icon={Clock3} label="Last activity" value={relativeTime(item.lastActivityAt, nowMs)} />
        </div>

        <div className="space-y-2 border-t pt-4">
          <div className="flex items-center justify-between gap-3">
            <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Candidate progress</p>
            <p className="text-xs text-muted-foreground">{item.joined === 0 ? "No participants yet" : `${item.submitted} of ${item.joined} submitted`}</p>
          </div>
          <Progress item={item} />
        </div>
      </div>
    </Card>
  );
}

export function CandidateAssessmentList({
  items,
  nowMs,
  onOpen,
}: {
  items: CandidateAssessmentOverviewDTO[];
  nowMs: number;
  onOpen: (item: CandidateAssessmentOverviewDTO) => void;
}) {
  return (
    <div className="space-y-3">
      {items.map((item) => (
        <AssessmentCard
          key={item.assessmentId}
          item={item}
          nowMs={nowMs}
          onOpen={onOpen}
        />
      ))}
    </div>
  );
}
