import {
  useSlideGenerationQueue,
  type MediaQueueJobKind,
  type TrackedSlideJob,
} from "@/features/coursemanagement/context/SlideGenerationQueueContext";
import { Badge } from "@/shared/components/ui/badge";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/shared/components/ui/popover";
import { cn } from "@/shared/lib/utils";
import {
  AlertCircle,
  CheckCircle2,
  Clock,
  ExternalLink,
  Loader2,
  Presentation,
  Video,
  X,
} from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";

type QueueFilter = "ALL" | MediaQueueJobKind;

function formatDuration(seconds: number): string {
  const total = Math.max(0, Math.round(seconds));
  const mins = Math.floor(total / 60);
  const secs = total % 60;
  return mins > 0 ? `${mins}m ${secs}s` : `${secs}s`;
}

function sortPriority(status: TrackedSlideJob["status"]): number {
  if (status === "QUEUED" || status === "RUNNING") return 0;
  if (status === "AWAITING_REVIEW") return 1;
  if (status === "FAILED") return 2;
  return 3;
}

export function SlideQueueFloatingWidget() {
  const {
    jobs,
    isExpanded,
    setIsExpanded,
    dismissJob,
    clearFinished,
  } = useSlideGenerationQueue();
  const navigate = useNavigate();
  const [filter, setFilter] = useState<QueueFilter>("ALL");

  const slideCount = useMemo(
    () => jobs.filter((j) => j.kind !== "VIDEO").length,
    [jobs],
  );
  const videoCount = useMemo(
    () => jobs.filter((j) => j.kind === "VIDEO").length,
    [jobs],
  );
  const hasSlides = slideCount > 0;
  const hasVideos = videoCount > 0;

  useEffect(() => {
    if (filter === "SLIDE" && !hasSlides) setFilter("ALL");
    if (filter === "VIDEO" && !hasVideos) setFilter("ALL");
  }, [filter, hasSlides, hasVideos]);

  const sortedJobs = useMemo(() => {
    const list =
      filter === "ALL"
        ? jobs
        : jobs.filter((j) =>
            filter === "VIDEO" ? j.kind === "VIDEO" : j.kind !== "VIDEO",
          );
    return [...list].sort((a, b) => {
      const diff = sortPriority(a.status) - sortPriority(b.status);
      if (diff !== 0) return diff;
      return Date.parse(b.updatedAt) - Date.parse(a.updatedAt);
    });
  }, [jobs, filter]);

  if (jobs.length === 0) {
    return null;
  }

  const activeCount = jobs.filter(
    (j) => j.status === "QUEUED" || j.status === "RUNNING",
  ).length;
  const succeededCount = jobs.filter((j) => j.status === "SUCCEEDED").length;
  const reviewCount = jobs.filter((j) => j.status === "AWAITING_REVIEW").length;
  const failedCount = jobs.filter((j) => j.status === "FAILED").length;
  const doneCount = succeededCount + reviewCount;
  const overallPercent = Math.round(
    jobs.reduce(
      (sum, j) =>
        sum +
        (j.status === "SUCCEEDED" ||
        j.status === "FAILED" ||
        j.status === "AWAITING_REVIEW"
          ? 100
          : j.progressPercent ?? 0),
      0,
    ) / jobs.length,
  );

  const ariaLabel =
    hasSlides && hasVideos
      ? "AI Media Generation Queue"
      : hasVideos
        ? "AI Video Generation Queue"
        : "AI Slide Generation Queue";

  const headerTitle =
    activeCount > 0
      ? hasSlides && hasVideos
        ? `Generating Media (${doneCount}/${jobs.length})`
        : hasVideos
          ? `Generating Videos (${doneCount}/${jobs.length})`
          : `Generating Slides (${doneCount}/${jobs.length})`
      : failedCount > 0
        ? hasSlides && hasVideos
          ? `Media Finished (${doneCount} ready, ${failedCount} failed)`
          : hasVideos
            ? `Videos Finished (${doneCount} ready, ${failedCount} failed)`
            : `Slides Finished (${succeededCount} ready, ${failedCount} failed)`
        : hasSlides && hasVideos
          ? `AI Media Ready (${doneCount}/${jobs.length})`
          : hasVideos
            ? `AI Videos Ready (${doneCount}/${jobs.length})`
            : `AI Slides Ready (${succeededCount}/${jobs.length})`;

  const footerHint =
    hasSlides && hasVideos
      ? "Click any item to open Studio"
      : hasVideos
        ? "Click any item to open AI Video Studio"
        : "Click any item to open AI Slide Studio";

  const isVideoOnly = hasVideos && !hasSlides;

  const pillToneClass =
    activeCount > 0
      ? isVideoOnly
        ? "border-violet-200 bg-violet-50 text-violet-700 hover:bg-violet-100 dark:border-violet-800 dark:bg-violet-950/60 dark:text-violet-200 dark:hover:bg-violet-950"
        : "border-blue-200 bg-blue-50 text-blue-700 hover:bg-blue-100 dark:border-blue-800 dark:bg-blue-950/60 dark:text-blue-200 dark:hover:bg-blue-950"
      : reviewCount > 0
        ? "border-amber-300 bg-amber-50 text-amber-800 hover:bg-amber-100 dark:border-amber-800 dark:bg-amber-950/60 dark:text-amber-200 dark:hover:bg-amber-950"
        : failedCount > 0 && doneCount === 0
          ? "border-rose-300 bg-rose-50 text-rose-700 hover:bg-rose-100 dark:border-rose-800 dark:bg-rose-950/60 dark:text-rose-200 dark:hover:bg-rose-950"
          : "border-emerald-300 bg-emerald-50 text-emerald-700 hover:bg-emerald-100 dark:border-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-200 dark:hover:bg-emerald-950";

  const openStudio = (job: TrackedSlideJob) => {
    const path = job.kind === "VIDEO" ? "/ai-video-studio" : "/ai-slide-studio";
    setIsExpanded(false);
    navigate(
      `${path}?courseId=${encodeURIComponent(job.courseId)}&lessonId=${encodeURIComponent(job.lessonId)}`,
    );
  };

  return (
    <Popover open={isExpanded} onOpenChange={setIsExpanded}>
      <PopoverTrigger asChild>
        <button
          type="button"
          aria-label={ariaLabel}
          aria-expanded={isExpanded}
          className={cn(
            "relative inline-flex h-11 sm:h-9 shrink-0 items-center gap-1.5 overflow-hidden rounded-full border px-2.5 sm:px-3 text-xs font-medium transition-colors cursor-pointer",
            pillToneClass,
          )}
        >
          {activeCount > 0 ? (
            <Loader2 className="h-3.5 w-3.5 shrink-0 animate-spin" />
          ) : reviewCount > 0 ? (
            <Clock className="h-3.5 w-3.5 shrink-0" />
          ) : failedCount > 0 && doneCount === 0 ? (
            <AlertCircle className="h-3.5 w-3.5 shrink-0" />
          ) : (
            <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
          )}

          {activeCount > 0 ? (
            <>
              <span className="hidden sm:inline whitespace-nowrap">
                Generating ({activeCount}) · {overallPercent}%
              </span>
              <span className="sm:hidden tabular-nums">{overallPercent}%</span>
              <span
                aria-hidden="true"
                className={cn(
                  "absolute bottom-0 left-0 h-0.5 transition-all duration-300",
                  isVideoOnly ? "bg-violet-500" : "bg-blue-500",
                )}
                style={{ width: `${overallPercent}%` }}
              />
            </>
          ) : reviewCount > 0 ? (
            <span className="whitespace-nowrap">
              <span className="hidden sm:inline">{reviewCount} outline ready</span>
              <span className="sm:hidden">{reviewCount}</span>
            </span>
          ) : failedCount > 0 && doneCount === 0 ? (
            <span className="whitespace-nowrap">
              <span className="hidden sm:inline">{failedCount} failed</span>
              <span className="sm:hidden">{failedCount}</span>
            </span>
          ) : (
            <span className="whitespace-nowrap">
              <span className="hidden sm:inline">{doneCount} ready</span>
              <span className="sm:hidden">{doneCount}</span>
            </span>
          )}
        </button>
      </PopoverTrigger>

      <PopoverContent
        align="end"
        sideOffset={8}
        className="w-80 sm:w-96 p-0 shadow-xl rounded-xl border border-border bg-popover overflow-hidden"
      >
        <div className="flex items-center justify-between gap-2 border-b border-border px-3.5 py-2.5">
          <div className="flex min-w-0 items-center gap-2">
            <h4 className="truncate text-xs font-semibold text-foreground">
              {headerTitle}
            </h4>
            {activeCount > 0 ? (
              <span className="shrink-0 text-[11px] font-medium tabular-nums text-muted-foreground">
                {overallPercent}%
              </span>
            ) : null}
          </div>

          {doneCount + failedCount > 0 ? (
            <button
              type="button"
              onClick={clearFinished}
              className="shrink-0 rounded px-1.5 py-0.5 text-[11px] font-medium text-muted-foreground hover:bg-muted hover:text-foreground transition-colors cursor-pointer"
            >
              Clear done
            </button>
          ) : null}
        </div>

        {hasSlides && hasVideos ? (
          <div
            role="tablist"
            aria-label="Filter media queue"
            className="flex items-center gap-1 border-b border-border bg-muted/40 px-3 py-1.5"
          >
            {(
              [
                { id: "ALL", label: `All (${jobs.length})` },
                { id: "SLIDE", label: `Slides (${slideCount})` },
                { id: "VIDEO", label: `Videos (${videoCount})` },
              ] as const
            ).map((tab) => {
              const selected = filter === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={selected}
                  onClick={() => setFilter(tab.id)}
                  className={cn(
                    "rounded-md px-2 py-1 text-[11px] font-medium transition-colors cursor-pointer",
                    selected
                      ? "bg-background text-foreground shadow-xs border border-border"
                      : "text-muted-foreground hover:text-foreground",
                  )}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>
        ) : null}

        <div className="max-h-80 divide-y divide-border overflow-y-auto">
          {sortedJobs.map((job) => {
            const active = job.status === "QUEUED" || job.status === "RUNNING";
            const succeeded = job.status === "SUCCEEDED";
            const awaitingReview = job.status === "AWAITING_REVIEW";
            const failed = job.status === "FAILED";
            const isVideo = job.kind === "VIDEO";

            return (
              <div
                key={job.jobId}
                className="flex items-start justify-between gap-2 px-3.5 py-2.5 transition-colors hover:bg-muted/50"
              >
                <button
                  type="button"
                  onClick={() => openStudio(job)}
                  className="min-w-0 flex-1 text-left cursor-pointer"
                >
                  <div className="flex items-center gap-1.5">
                    {isVideo ? (
                      <Video className="h-3.5 w-3.5 shrink-0 text-violet-600 dark:text-violet-400" />
                    ) : (
                      <Presentation className="h-3.5 w-3.5 shrink-0 text-blue-600 dark:text-blue-400" />
                    )}
                    <span className="truncate text-xs font-medium text-foreground">
                      {job.lessonTitle}
                    </span>
                  </div>
                  {job.courseTitle ? (
                    <p className="mt-0.5 truncate pl-5 text-[11px] text-muted-foreground">
                      {job.courseTitle}
                    </p>
                  ) : null}

                  <div className="mt-1.5 flex flex-wrap items-center gap-1.5 pl-5">
                    <Badge
                      variant="outline"
                      className={cn(
                        "px-1.5 py-0 text-[10px]",
                        succeeded
                          ? "border-emerald-300 bg-emerald-50 text-emerald-700 dark:border-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300"
                          : awaitingReview
                            ? "border-amber-300 bg-amber-50 text-amber-800 dark:border-amber-800 dark:bg-amber-950/60 dark:text-amber-300"
                            : failed
                              ? "border-rose-300 bg-rose-50 text-rose-700 dark:border-rose-800 dark:bg-rose-950/60 dark:text-rose-300"
                              : job.status === "QUEUED"
                                ? "border-amber-300 bg-amber-50 text-amber-800 dark:border-amber-800 dark:bg-amber-950/60 dark:text-amber-300"
                                : isVideo
                                  ? "border-violet-300 bg-violet-50 text-violet-700 dark:border-violet-800 dark:bg-violet-950/60 dark:text-violet-300"
                                  : "border-blue-300 bg-blue-50 text-blue-700 dark:border-blue-800 dark:bg-blue-950/60 dark:text-blue-300",
                      )}
                    >
                      {succeeded
                        ? isVideo
                          ? job.videoDurationSeconds
                            ? `Ready (${formatDuration(job.videoDurationSeconds)})`
                            : "Ready"
                          : job.slideCount
                            ? `Ready (${job.slideCount} slides)`
                            : "Ready"
                        : awaitingReview
                          ? "Outline Ready"
                          : failed
                            ? "Failed"
                            : job.status === "QUEUED"
                              ? "Queued"
                              : `Generating ${job.progressPercent}%`}
                    </Badge>
                    <span
                      className={cn(
                        "inline-flex items-center gap-0.5 text-[10px] font-medium hover:underline",
                        awaitingReview
                          ? "text-amber-700 dark:text-amber-300"
                          : isVideo
                            ? "text-violet-700 dark:text-violet-300"
                            : "text-blue-700 dark:text-blue-300",
                      )}
                    >
                      {awaitingReview ? "Review Outline" : "Open Studio"}
                      <ExternalLink className="h-2.5 w-2.5" />
                    </span>
                  </div>

                  {active && isVideo && (job.statusMessage || job.stage) ? (
                    <p className="mt-1 truncate pl-5 text-[10px] text-muted-foreground">
                      {job.statusMessage || job.stage}
                    </p>
                  ) : null}

                  {active ? (
                    <div className="mt-1.5 pl-5">
                      <div className="h-1 w-full overflow-hidden rounded-full bg-muted">
                        <div
                          className={cn(
                            "h-full rounded-full transition-all duration-300",
                            isVideo ? "bg-violet-600" : "bg-blue-600",
                          )}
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
                    className="rounded p-0.5 text-muted-foreground hover:bg-muted hover:text-foreground cursor-pointer"
                  >
                    <X className="h-3 w-3" />
                  </button>
                ) : null}
              </div>
            );
          })}
        </div>

        {doneCount + failedCount > 0 ? (
          <div className="flex items-center justify-between border-t border-border bg-muted/40 px-3.5 py-1.5">
            <span className="text-[11px] text-muted-foreground">
              {footerHint}
            </span>
          </div>
        ) : null}
      </PopoverContent>
    </Popover>
  );
}

export const MediaQueuePopover = SlideQueueFloatingWidget;
