import type { CandidateAssessmentDetailDTO } from "@/features/testmanagement/types/candidateHub";
import { percentText } from "@/features/testmanagement/utils/candidateHub.utils";
import { Card } from "@/shared/components/ui/card";

function Stat({
  label,
  value,
  hint,
}: {
  label: string;
  value: string;
  hint?: string;
}) {
  return (
    <Card className="gap-1 p-4" title={hint}>
      <p className="text-xs font-medium text-muted-foreground">{label}</p>
      <p className="text-2xl font-semibold tabular-nums">{value}</p>
    </Card>
  );
}

export function CandidateStatsStrip({
  detail,
}: {
  detail: CandidateAssessmentDetailDTO;
}) {
  const { assessment } = detail;
  const unavailable = !detail.gradesAvailable;
  return (
    <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
      <Stat label="Joined" value={String(assessment.joined)} />
      <Stat label="In progress" value={String(assessment.inProgress)} />
      <Stat label="Submitted" value={String(assessment.submitted)} />
      <Stat
        label="To grade"
        value={
          unavailable || detail.toGrade == null ? "—" : String(detail.toGrade)
        }
        hint={
          unavailable
            ? "The grading service could not be reached"
            : "Submitted attempts with a question waiting for a person"
        }
      />
      <Stat
        label="Average score"
        value={unavailable ? "—" : percentText(detail.averagePercent)}
        hint={
          unavailable
            ? "The grading service could not be reached"
            : "Average of attempts that are fully graded"
        }
      />
    </div>
  );
}
