import { ASSISTANCE_LABELS, targetLevelLabel, type CompetenceEvidence, type InterviewTargetLevel } from "../../testmanagement/utils/interview_target_levels";

interface Props {
    target?: InterviewTargetLevel | null;
    evidence?: CompetenceEvidence;
}

export function CompetenceSummary({ target, evidence }: Props) {
    return (
        <div className="space-y-1 text-xs text-muted-foreground">
            <p>Target competence: {targetLevelLabel(target)}</p>
            {evidence?.demonstratedLevel && <p>Demonstrated: {targetLevelLabel(evidence.demonstratedLevel)}</p>}
            {evidence?.assistance && <p>AI observation: {ASSISTANCE_LABELS[evidence.assistance]}</p>}
        </div>
    );
}
