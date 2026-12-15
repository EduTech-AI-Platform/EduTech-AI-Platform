import { reviewDisplayLabel } from "../../utils/review_display.utils";
import { ListChecks } from "lucide-react";
import type { ReviewRubricPreview } from "../../types/peer_review";

export function RubricPreview({ rubric, versionNumber }: { rubric?: ReviewRubricPreview; versionNumber: number }) {
  const version = rubric?.versions.find(item => item.number === versionNumber);
  const total = version?.criteria.reduce((sum, item) => sum + item.maxScore, 0) ?? 0;
  return <section className="space-y-4" aria-label="Rubric preview">
    <div className="flex flex-wrap items-center justify-between gap-3">
      <h2 className="flex min-w-0 flex-1 items-start gap-2 text-base font-semibold leading-6 sm:text-lg"><ListChecks className="mt-1 size-5 shrink-0 text-[#1e40af]" /><span>Rubric preview: {reviewDisplayLabel(rubric?.name, "Assessment rubric")}<span className="block">(Version {versionNumber})</span></span></h2>
      <span className="max-w-52 rounded bg-[#e5eeff] px-3 py-2 text-xs font-semibold text-[#00288e] dark:bg-blue-950 dark:text-blue-200">Maximum score per question: {total.toFixed(1)} points</span>
    </div>
    <div className="space-y-2">{version?.criteria.map((criterion, index) => <div key={criterion.id} className="flex flex-wrap items-start gap-3 rounded-lg bg-[#eff4ff] px-4 py-4 dark:bg-blue-950/40">
      <span className="rounded bg-white px-2 py-1 font-mono text-sm text-[#00288e] dark:bg-slate-900 dark:text-blue-200">{String(index + 1).padStart(2, "0")}</span>
      <div className="min-w-0 flex-1"><h3 className="text-sm font-medium">{criterion.name}</h3><p className="mt-1 text-xs leading-5 text-muted-foreground">{criterion.description}</p></div>
      <span className="ml-auto rounded bg-white px-3 py-2 text-xs font-medium text-[#00288e] dark:bg-slate-900 dark:text-blue-200">Maximum score: <strong>{criterion.maxScore.toFixed(1)} points</strong></span>
    </div>)}</div>
  </section>;
}
