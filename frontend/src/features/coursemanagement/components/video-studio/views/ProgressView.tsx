import { Button } from "@/shared/components/ui/button";
import { cn } from "@/shared/lib/utils";
import { ArrowLeft, CircleAlert } from "lucide-react";
import type { LessonMediaJob, PromptVideoStage } from "../../../types/lesson-media.types";
import { friendlyError } from "../../../utils/friendly-error";
import { copy, linkStyle, primary } from "../video-studio.copy";

const stageIndexes: Record<PromptVideoStage, number> = {
  BRIEFING: 0, OUTLINING: 1, AWAITING_REVIEW: 1, SCRIPTING: 2,
  RECORDING: 3, RENDERING: 4, QUALITY_CHECK: 5, DONE: 5, FAILED: 0,
};

export function ProgressView({ job, prompt, failure, onRetry, onBack }: {
  job?: LessonMediaJob | null;
  prompt: boolean;
  failure?: { code?: string; detail?: string };
  onRetry: () => void;
  onBack?: () => void;
}) {
  if (failure) {
    return (
      <div className="space-y-6 rounded-lg bg-red-50 p-5 text-red-900 sm:p-6">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="space-y-2">
            <h3 data-view-heading tabIndex={-1} className="flex items-center gap-2 font-semibold">
              <CircleAlert className="size-5 shrink-0" aria-hidden />{copy.failed}
            </h3>
            <p className="text-sm">{friendlyError(failure.code || failure.detail)}</p>
          </div>
          <Button type="button" className={primary} onClick={onRetry}>{copy.retry}</Button>
        </div>
        {failure.detail && <details className="break-words text-xs">
          <summary className="cursor-pointer font-medium">{copy.technical}</summary>
          <p className="mt-2 whitespace-pre-wrap">{failure.detail}</p>
        </details>}
        {onBack && <button type="button" className={`flex items-center gap-2 ${linkStyle}`} onClick={onBack}>
          <ArrowLeft className="size-4" aria-hidden />{copy.back}
        </button>}
      </div>
    );
  }

  const percent = Math.min(100, Math.max(0, Math.round(job?.progressPercent ?? 0)));
  const stages = prompt ? copy.promptStages : copy.slideStages;
  const fallbackIndex = Math.min(stages.length - 1, Math.floor(percent * stages.length / 100));
  const step = prompt && job?.stage ? stageIndexes[job.stage] ?? fallbackIndex
    : !prompt && job?.step === "TTS_NARRATION" ? 0 : fallbackIndex;
  return (
    <div className="space-y-6 rounded-lg border border-slate-200 p-5 sm:p-6">
      <div className="space-y-3">
        <div className="flex items-center justify-between gap-3">
          <h3 data-view-heading tabIndex={-1} className="font-semibold text-slate-900">{copy.generating}</h3>
          <span className="text-sm font-semibold tabular-nums text-blue-800">{percent}%</span>
        </div>
        <div role="progressbar" aria-label={copy.generating} aria-valuemin={0} aria-valuemax={100} aria-valuenow={percent}
          className="h-2 overflow-hidden rounded-full bg-slate-100">
          <div className="h-full rounded-full bg-blue-700" style={{ width: `${percent}%` }} />
        </div>
      </div>
      <ol className="flex flex-wrap gap-x-4 gap-y-3">
        {stages.map((label, index) => <li key={label} aria-current={index === step ? "step" : undefined}
          className={cn("flex items-center gap-2 text-xs", index === step ? "font-semibold text-blue-800" : "text-slate-600")}>
          <span className="w-3 text-center" aria-hidden>{index < step ? "✓" : index === step ? "●" : "○"}</span>{label}
        </li>)}
      </ol>
      <p className="text-sm text-slate-500">{copy.keepWorking}</p>
    </div>
  );
}
