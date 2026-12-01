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
import { ChevronRight } from "lucide-react";

function Progress({ item }: { item: CandidateAssessmentOverviewDTO }) {
  const shares = progressShares(item);
  const text =
    item.joined +
    " joined · " +
    item.submitted +
    " submitted · " +
    item.inProgress +
    " in progress";
  return (
    <div className="space-y-1.5">
      <div
        role="img"
        aria-label={text}
        className="flex h-2 w-full max-w-md overflow-hidden rounded-full bg-muted"
      >
        <div
          className="h-full bg-emerald-500"
          style={{ width: shares.submitted + "%" }}
        />
        <div
          className="h-full bg-amber-400"
          style={{ width: shares.inProgress + "%" }}
        />
      </div>
      <p className="text-xs text-muted-foreground">{text}</p>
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
    <Card className="gap-3 p-5 transition-colors hover:border-primary/40">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0 space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="text-base font-semibold">{item.title}</h2>
            {item.versionNumber ? (
              <Badge variant="outline">v{item.versionNumber}</Badge>
            ) : null}
            {item.status === "CLOSED" && (
              <Badge variant="secondary">Closed</Badge>
            )}
          </div>
          <p className="text-sm text-muted-foreground">
            {questionSummary(item)}
            {duration ? " · " + duration : ""}
          </p>
        </div>
        <Button variant="outline" size="sm" onClick={() => onOpen(item)}>
          Open links <ChevronRight className="h-4 w-4" />
        </Button>
      </div>

      <Progress item={item} />

      <div className="flex flex-wrap gap-x-6 gap-y-1 text-sm">
        <span>
          <span className="font-medium tabular-nums">{item.activeLinks}</span>{" "}
          <span className="text-muted-foreground">
            active of {item.links} {item.links === 1 ? "link" : "links"}
          </span>
        </span>
        <span className="text-muted-foreground">
          Last activity {relativeTime(item.lastActivityAt, nowMs)}
        </span>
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
