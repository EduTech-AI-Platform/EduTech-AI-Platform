import { ShieldAlert, ThumbsUp, TrendingUp } from "lucide-react";
import { cn } from "@/shared/lib/utils";
import { formatDateTime } from "../utils/format";
import { demonstratedLevelLabel, reportViewOf } from "../utils/report";
import type { InterviewReport } from "../types/interview.types";

const HIGH_SCORE = 75;
const MEDIUM_SCORE = 50;
const NO_SCORE_RING = "border-slate-300 text-slate-500";

function ringClasses(score: number | null): string {
    if (score === null) return NO_SCORE_RING;
    if (score >= HIGH_SCORE) return "border-emerald-500 text-emerald-700";
    if (score >= MEDIUM_SCORE) return "border-amber-500 text-amber-700";
    return "border-rose-500 text-rose-700";
}

function footnote(report: InterviewReport): string {
    if (report.status === "APPROVED" && report.autoApproved) {
        return "The system approved this report on its own because the AI raised no concern. The person who created the interview can still reopen it.";
    }
    if (report.status === "APPROVED") return "A person approved this report.";
    if (report.status === "REJECTED") return "A person rejected this report. No result was sent.";
    return "This is a draft written by the AI. It is a proposal for a person to check. Nothing is decided until the creator of the interview approves or rejects it.";
}

export function ReportPanel({ report, targeted }: { report: InterviewReport; targeted?: boolean }) {
    const view = reportViewOf(report);
    if (!view) return null;
    const criteria = report.rubric?.criteria ?? [];
    const showLevel = targeted ?? criteria.some(item => item.targetLevel);
    return (
        <div className="space-y-4">
            <div className="flex items-center gap-4">
                <div className={cn("flex size-20 shrink-0 items-center justify-center rounded-full border-4 text-2xl font-bold", ringClasses(report.score100))}>
                    {report.score100 ?? "-"}
                </div>
                <div className="min-w-0">
                    <p className="text-sm font-medium">
                        {report.score100 === null ? "No score yet" : "Score (out of 100)"}
                        {showLevel && <span className="ml-2">Demonstrated level · {demonstratedLevelLabel(criteria, view.criteria)}</span>}
                        {!showLevel && report.rank && <span className="ml-2 rounded-full border px-2 py-0.5 text-xs font-semibold">Rank {report.rank}</span>}
                    </p>
                    <p className="text-sm text-muted-foreground">{view.summary}</p>
                </div>
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
                <section>
                    <h4 className="flex items-center gap-1.5 text-sm font-semibold"><ThumbsUp className="size-4 text-emerald-600" aria-hidden="true" /> Strengths</h4>
                    <ul className="mt-1 list-disc space-y-1 pl-5 text-sm">
                        {view.strengths.map((line) => <li key={line}>{line}</li>)}
                    </ul>
                </section>
                <section>
                    <h4 className="flex items-center gap-1.5 text-sm font-semibold"><TrendingUp className="size-4 text-amber-600" aria-hidden="true" /> Concerns</h4>
                    <ul className="mt-1 list-disc space-y-1 pl-5 text-sm">
                        {view.concerns.map((line) => <li key={line}>{line}</li>)}
                    </ul>
                </section>
            </div>
            {view.notes.length > 0 && (
                <ul className="list-disc space-y-1 rounded-md bg-amber-50 py-2 pl-7 pr-3 text-xs text-amber-900">
                    {view.notes.map((note) => <li key={note}>{note}</li>)}
                </ul>
            )}
            <p className="flex items-start gap-2 rounded-md bg-slate-50 px-3 py-2 text-xs text-slate-600">
                <ShieldAlert className="mt-0.5 size-3.5 shrink-0" aria-hidden="true" />
                <span>
                    {footnote(report)}
                    {report.model && report.generatedAt && ` Written by ${report.model} on ${formatDateTime(report.generatedAt)}.`}
                </span>
            </p>
        </div>
    );
}
