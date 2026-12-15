import type { CandidateMemberDTO } from "@/features/testmanagement/types/candidateGroup";
import { scoreView } from "@/features/testmanagement/utils/candidateGroup.utils";
import {
  BAND_LABEL,
  BAND_PILL,
} from "@/features/testmanagement/utils/scoreBand.utils";
import { cn } from "@/shared/lib/utils";

type ScoreFields = Pick<
  CandidateMemberDTO,
  | "scoreStatus"
  | "autoScore"
  | "manualScore"
  | "maxScore"
  | "pendingManualCount"
  | "scoreBand"
>;

export function ScoreText({ member }: { member: ScoreFields }) {
  const view = scoreView(member);
  const band = member.scoreBand ?? null;
  return (
    <span className="inline-flex flex-col items-start gap-0.5">
      <span
        title={band ? BAND_LABEL[band] : view.scoreTitle}
        className={cn(
          view.score === "—" ? "text-muted-foreground" : "font-medium",
          band && BAND_PILL[band],
        )}
      >
        {view.score}
      </span>
      {band && band !== "PASS" && (
        <span className="text-xs text-muted-foreground">
          {BAND_LABEL[band]}
        </span>
      )}
    </span>
  );
}
