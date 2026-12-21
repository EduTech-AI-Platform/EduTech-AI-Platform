import { CriterionLevelStrip } from "./CriterionLevelStrip";
import { LockKeyhole } from "lucide-react";
import type { ReviewRubricPreview } from "../../types/peer_review";
import { reviewDisplayLabel } from "../../utils/review_display.utils";

export function ReviewRubricTable({ rubric, versionNumber }: { rubric: ReviewRubricPreview; versionNumber: number }) {
  const criteria = rubric.versions.find(version => version.number === versionNumber)?.criteria ?? [];
  const total = criteria.reduce((sum, criterion) => sum + criterion.maxScore, 0);
  return <section aria-label="Rubric preview" className="space-y-3">
    <div className="flex flex-wrap items-center justify-between gap-3">
      <div className="min-w-0"><h3 className="text-lg font-semibold">Question rubric</h3><p className="mt-1 break-words text-sm text-muted-foreground">{reviewDisplayLabel(rubric.name, "Question rubric")} <span className="ml-1 inline-block rounded bg-blue-50 px-2 py-1 text-xs text-blue-900 dark:bg-blue-950 dark:text-blue-200">Version {versionNumber}</span></p></div>
      <p className="shrink-0 rounded-full bg-blue-50 px-3 py-1.5 text-xs dark:bg-blue-950">Total rubric points: <strong className="text-blue-900 dark:text-blue-200">{total.toFixed(1)}</strong></p>
    </div>
    <div className="overflow-hidden rounded-lg border border-slate-200 dark:border-slate-700">
      <table className="w-full table-fixed text-left text-sm">
        <caption className="sr-only">Rubric criteria and maximum points</caption>
        <thead className="bg-[#eff4ff] text-[11px] uppercase tracking-wide dark:bg-blue-950"><tr><th className="w-[32%] p-3 font-medium">Criterion</th><th className="hidden p-3 font-medium sm:table-cell">Description</th><th className="w-24 p-3 text-right font-medium sm:w-28">Max points</th></tr></thead>
        <tbody className="divide-y divide-slate-100 dark:divide-slate-800">{criteria.map(criterion => <tr key={criterion.id}>
          <th scope="row" className="break-words p-3 align-top font-semibold sm:py-5">{criterion.name}<p className="mt-2 text-xs font-normal leading-5 text-muted-foreground sm:hidden">{criterion.description}</p></th>
          <td className="hidden break-words p-3 align-top leading-6 text-muted-foreground sm:table-cell sm:py-5">{criterion.description}<CriterionLevelStrip levels={criterion.levels ?? []} score={undefined} /></td>
          <td className="p-3 text-right align-top tabular-nums sm:py-5"><strong>{criterion.maxScore.toFixed(1)} pts</strong><span className="mt-1 block text-xs text-muted-foreground">{total > 0 ? Math.round(criterion.maxScore / total * 100) : 0}%</span></td>
        </tr>)}</tbody>
        <tfoot className="border-t bg-[#eff4ff] dark:bg-blue-950"><tr><th className="p-3">Total points</th><td className="hidden p-3 text-xs text-muted-foreground sm:table-cell">{criteria.length} criteria</td><td className="p-3 text-right font-semibold tabular-nums text-blue-900 dark:text-blue-200">{total.toFixed(1)}</td></tr></tfoot>
      </table>
    </div>
    <p className="flex items-start gap-2 rounded-lg bg-slate-50 p-3 text-xs leading-5 text-muted-foreground dark:bg-slate-900"><LockKeyhole className="mt-0.5 size-4 shrink-0" />Rubric is read-only. Configure criteria and points in Assessment.</p>
  </section>;
}
