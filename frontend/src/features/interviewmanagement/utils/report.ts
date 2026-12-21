import { targetLevelLabel, type CompetenceEvidence } from "../../testmanagement/utils/interview_target_levels";
import type { AiReport, CriterionScore, InterviewReport, RubricCriterion } from "../types/interview.types";

const MS_PER_SECOND = 1000;
const SECONDS_PER_MINUTE = 60;
const TWO_DIGITS = 2;

export function reportViewOf(report: InterviewReport): AiReport | null {
    return report.review ?? report.ai;
}

export function criterionOf(report: InterviewReport, score: CriterionScore): RubricCriterion | null {
    return report.rubric?.criteria.find((criterion) => criterion.key === score.key) ?? null;
}

export function formatOffset(milliseconds: number): string {
    const totalSeconds = Math.floor(milliseconds / MS_PER_SECOND);
    const minutes = Math.floor(totalSeconds / SECONDS_PER_MINUTE);
    const seconds = totalSeconds % SECONDS_PER_MINUTE;
    return `${minutes}:${String(seconds).padStart(TWO_DIGITS, "0")}`;
}

export function demonstratedLevelLabel(criteria: { key: string }[], scores: (CompetenceEvidence & { key: string })[]) {
    const levels = criteria.map(criterion => {
        const observation = scores.find(score => score.key === criterion.key);
        return observation?.assistance === "INSUFFICIENT_EVIDENCE" ? null : observation?.demonstratedLevel;
    });
    if (!levels.length || levels.some(level => !level)) return "Not established across all criteria";
    return new Set(levels).size === 1 ? targetLevelLabel(levels[0]) : "Varies by criterion";
}
