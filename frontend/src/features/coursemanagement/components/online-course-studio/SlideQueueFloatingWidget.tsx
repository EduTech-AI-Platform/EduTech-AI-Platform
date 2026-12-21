import { useSlideGenerationQueue } from "@/features/coursemanagement/context/SlideGenerationQueueContext";
import { Badge } from "@/shared/components/ui/badge";
import { Button } from "@/shared/components/ui/button";
import { cn } from "@/shared/lib/utils";
import {
  AlertCircle,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  ExternalLink,
  Loader2,
  Presentation,
  X,
} from "lucide-react";
import { useNavigate } from "react-router-dom";

export function SlideQueueFloatingWidget() {
  const {
    jobs,
    isExpanded,
    toggleExpanded,
    dismissJob,
    clearFinished,
  } = useSlideGenerationQueue();
  const navigate = useNavigate();

  if (jobs.length === 0) {
    return null;
  }

  const activeCount = jobs.filter(
    (j) => j.status === "QUEUED" || j.status === "RUNNING",
  ).length;
  const succeededCount = jobs.filter((j) => j.status === "SUCCEEDED").length;
  const failedCount = jobs.filter((j) => j.status === "FAILED").length;
  const overallPercent = Math.round(
    jobs.reduce(
      (sum, j) =>
        sum + (j.status === "SUCCEEDED" || j.status === "FAILED" ? 100 : j.progressPercent ?? 0),
      0,
    ) / jobs.length,
  );

  const openStudio = (courseId: string, lessonId: string) => {
    navigate(
      `/ai-slide-studio?courseId=${encodeURIComponent(courseId)}&lessonId=${encodeURIComponent(lessonId)}`,
    );
  };

  return (
    <aside
      aria-label="AI Slide Generation Queue"
      className="fixed bottom-4 left-4 z-40 w-[340px] max-w-[calc(100vw-2rem)] overflow-hidden rounded-xl border border-slate-200 bg-white shadow-lg"
    >
      <div className="flex items-center justify-between gap-2 bg-slate-50 px-3 py-2.5">
        <button
          type="button"
          onClick={toggleExpanded}
          aria-expanded={isExpanded}
          aria-label={isExpanded ? "Collapse slide queue" : "Expand slide queue"}
          className="flex min-w-0 flex-1 items-center gap-2 text-left"
        >
          {activeCount > 0 ? (
            <Loader2 className="h-4 w-4 shrink-0 animate-spin text-blue-600" />
          ) : failedCount > 0 && succeededCount === 0 ? (
            <AlertCircle className="h-4 w-4 shrink-0 text-rose-600" />
          ) : (
            <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
          )}

          <div className="min-w-0 flex-1">
            <div className="flex items-center justify-between gap-1.5">
              <span className="truncate text-xs font-semibold text-slate-900">
                {activeCount > 0
                  ? `Generating Slides (${succeededCount}/${jobs.length})`
                  : failedCount > 0
                    ? `Slides Finished (${succeededCount} ready, ${failedCount} failed)`
                    : `AI Slides Ready (${succeededCount}/${jobs.length})`}
              </span>
              {activeCount > 0 ? (
                <span className="shrink-0 text-[11px] font-medium text-blue-700">
                  {overallPercent}%
                </span>
              ) : null}
            </div>

            {activeCount > 0 ? (
              <div className="mt-1 h-1 w-full overflow-hidden rounded-full bg-slate-200">
                <div
                  className="h-full rounded-full bg-blue-600 transition-all duration-300"
                  style={{ width: `${overallPercent}%` }}
                />
              </div>
            ) : null}
          </div>
        </button>

        <div className="flex shrink-0 items-center gap-1">
          <Button
            type="button"
            size="icon-xs"
            variant="ghost"
            onClick={toggleExpanded}
            aria-label={isExpanded ? "Collapse slide queue panel" : "Expand slide queue panel"}
          >
            {isExpanded ? (
              <ChevronDown className="h-3.5 w-3.5 text-slate-600" />
            ) : (
              <ChevronUp className="h-3.5 w-3.5 text-slate-600" />
            )}
          </Button>
          {activeCount === 0 ? (
            <Button
              type="button"
              size="icon-xs"
              variant="ghost"
              aria-label="Clear finished slide queue"
              onClick={clearFinished}
            >
              <X className="h-3.5 w-3.5 text-slate-500" />
            </Button>
          ) : null}
        </div>
      </div>

      {isExpanded ? (
        <div className="border-t border-slate-200 bg-white">
          <div className="max-h-72 divide-y divide-slate-100 overflow-y-auto">
            {jobs.map((job) => {
              const active = job.status === "QUEUED" || job.status === "RUNNING";
              const succeeded = job.status === "SUCCEEDED";
              const failed = job.status === "FAILED";

              return (
                <div
                  key={job.jobId}
                  className="flex items-start justify-between gap-2 px-3 py-2.5 transition-colors hover:bg-slate-50/80"
                >
                  <button
                    type="button"
                    onClick={() => openStudio(job.courseId, job.lessonId)}
                    className="min-w-0 flex-1 text-left"
                  >
                    <div className="flex items-center gap-1.5">
                      <Presentation className="h-3.5 w-3.5 shrink-0 text-blue-600" />
                      <span className="truncate text-xs font-medium text-slate-900">
                        {job.lessonTitle}
                      </span>
                    </div>
                    {job.courseTitle ? (
                      <p className="mt-0.5 truncate pl-5 text-[11px] text-slate-500">
                        {job.courseTitle}
                      </p>
                    ) : null}

                    <div className="mt-1.5 flex flex-wrap items-center gap-1.5 pl-5">
                      <Badge
                        variant="outline"
                        className={cn(
                          "px-1.5 py-0 text-[10px]",
                          succeeded
                            ? "border-emerald-300 bg-emerald-50 text-emerald-700"
                            : failed
                              ? "border-rose-300 bg-rose-50 text-rose-700"
                              : job.status === "QUEUED"
                                ? "border-amber-300 bg-amber-50 text-amber-800"
                                : "border-blue-300 bg-blue-50 text-blue-700",
                        )}
                      >
                        {succeeded
                          ? job.slideCount
                            ? `Ready (${job.slideCount} slides)`
                            : "Ready"
                          : failed
                            ? "Failed"
                            : job.status === "QUEUED"
                              ? "Queued"
                              : `Generating ${job.progressPercent}%`}
                      </Badge>
                      <span className="inline-flex items-center gap-0.5 text-[10px] font-medium text-blue-700 hover:underline">
                        Open Studio
                        <ExternalLink className="h-2.5 w-2.5" />
                      </span>
                    </div>

                    {active ? (
                      <div className="mt-1.5 pl-5">
                        <div className="h-1 w-full overflow-hidden rounded-full bg-slate-100">
                          <div
                            className="h-full rounded-full bg-blue-600 transition-all duration-300"
                            style={{ width: `${job.progressPercent}%` }}
                          />
                        </div>
                      </div>
                    ) : null}
                  </button>

                  {!active ? (
                    <button
                      type="button"
                      aria-label={`Dismiss ${job.lessonTitle}`}
                      onClick={() => dismissJob(job.jobId)}
                      className="rounded p-0.5 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
                    >
                      <X className="h-3 w-3" />
                    </button>
                  ) : null}
                </div>
              );
            })}
          </div>

          {succeededCount + failedCount > 0 ? (
            <div className="flex items-center justify-between border-t border-slate-100 bg-slate-50/70 px-3 py-1.5">
              <span className="text-[11px] text-slate-500">
                Click any item to open AI Slide Studio
              </span>
              <button
                type="button"
                onClick={clearFinished}
                className="text-[11px] font-medium text-slate-600 hover:text-slate-900"
              >
                Clear done
              </button>
            </div>
          ) : null}
        </div>
      ) : null}
    </aside>
  );
}
