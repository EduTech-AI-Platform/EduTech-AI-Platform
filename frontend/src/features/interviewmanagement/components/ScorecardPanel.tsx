import { CompetenceSummary } from "./CompetenceSummary";
import { Quote } from "lucide-react";
import { cn } from "@/shared/lib/utils";
import type { CriterionScore, EvidenceSelection, InterviewReport } from "../types/interview.types";
import { criterionOf, formatOffset, reportViewOf } from "../utils/report";

const PERCENT = 100;

interface ScorecardPanelProps {
    report: InterviewReport;
    selected: EvidenceSelection | null;
    onSelect: (selection: EvidenceSelection) => void;
}

function CriterionCard({ report, score, selected, onSelect }: {
    report: InterviewReport;
    score: CriterionScore;
    selected: EvidenceSelection | null;
    onSelect: (selection: EvidenceSelection) => void;
}) {
    const criterion = criterionOf(report, score);
    const maxScore = criterion?.maxScore ?? null;
    return (
        <li className="space-y-2 rounded-lg border p-3" data-testid={`criterion-${score.key}`}>
            <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-sm font-semibold">
                    {criterion?.name ?? score.key}
                    {score.levelLabel && <span className="ml-1 font-normal text-muted-foreground">· {score.levelLabel}</span>}
                </p>
                {score.score === null ? <span className="text-xs font-medium text-amber-800">Needs review</span> : <span className="rounded-full border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-xs font-semibold text-emerald-700">
                    {maxScore === null ? score.score : `${score.score}/${maxScore}`}
                </span>}
            </div>
            <CompetenceSummary target={criterion?.targetLevel} evidence={score} />
            {score.score !== null && maxScore !== null && maxScore > 0 && (
                <div className="h-1.5 overflow-hidden rounded-full bg-slate-100" aria-hidden="true">
                    <div className="h-full rounded-full bg-emerald-500" style={{ width: `${Math.min(PERCENT, (score.score / maxScore) * PERCENT)}%` }} />
                </div>
            )}
            {score.rationale && <p className="text-sm text-muted-foreground">{score.rationale}</p>}
            {score.evidence.length > 0 && (
                <ul className="space-y-1.5">
                    {score.evidence.map((item) => {
                        const active = selected?.quote === item.quote;
                        return (
                            <li key={`${item.startMs ?? "none"}-${item.quote}`}>
                                <button
                                    type="button"
                                    aria-pressed={active}
                                    onClick={() => onSelect({ quote: item.quote })}
                                    className={cn(
                                        "flex w-full items-start gap-2 rounded-md border px-2 py-1.5 text-left text-sm hover:bg-amber-50",
                                        active ? "border-amber-400 bg-amber-50" : "border-transparent bg-slate-50",
                                    )}
                                >
                                    <Quote className="mt-0.5 size-3.5 shrink-0 text-amber-600" aria-hidden="true" />
                                    <span className="min-w-0 flex-1">&ldquo;{item.quote}&rdquo;</span>
                                    {item.startMs !== null && <span className="shrink-0 text-xs text-muted-foreground">{formatOffset(item.startMs)}</span>}
                                </button>
                            </li>
                        );
                    })}
                </ul>
            )}
        </li>
    );
}

export function ScorecardPanel({ report, selected, onSelect }: ScorecardPanelProps) {
    const view = reportViewOf(report);
    if (!view) return null;
    return (
        <div className="space-y-3">
            {report.rubric && (
                <p className="text-xs text-muted-foreground">
                    Scored against the rubric &ldquo;{report.rubric.title}&rdquo; (version {report.rubric.version}).
                </p>
            )}
            <ul className="space-y-3">
                {view.criteria.map((score) => (
                    <CriterionCard key={score.key} report={report} score={score} selected={selected} onSelect={onSelect} />
                ))}
            </ul>
        </div>
    );
}
