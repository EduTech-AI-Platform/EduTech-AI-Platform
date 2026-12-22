import { TTS_VOICE_OPTIONS } from "@/features/coursemanagement/api/lesson-media.api";
import { PptxTemplateSelector } from "@/features/coursemanagement/components/online-course-studio/PptxTemplateSelector";
import { useSlideGenerationQueue } from "@/features/coursemanagement/context/SlideGenerationQueueContext";
import { useBatchGenerateSlidesMutation } from "@/features/coursemanagement/hooks/useOnlineCourses";
import {
  useCourseOutlinesQuery,
  useUploadCourseDocxOutlineMutation,
} from "@/features/coursemanagement/hooks/useSlideStudio";
import type {
  BatchSlideLessonItem,
  LessonMediaJob,
} from "@/features/coursemanagement/types/lesson-media.types";
import type {
  OnlineLesson,
  OnlineModule,
} from "@/features/coursemanagement/types/online-course.types";
import type {
  LessonOutline,
  OutlineUsageMode,
  SlideAspectRatio,
} from "@/features/coursemanagement/types/slide-studio.types";
import { Badge } from "@/shared/components/ui/badge";
import { Button } from "@/shared/components/ui/button";
import { Checkbox } from "@/shared/components/ui/checkbox";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/shared/components/ui/dialog";
import { Input } from "@/shared/components/ui/input";
import { Label } from "@/shared/components/ui/label";
import { Textarea } from "@/shared/components/ui/textarea";
import {
  AlertCircle,
  CheckCircle2,
  ExternalLink,
  FileText,
  FileUp,
  Layers,
  Loader2,
  Presentation,
  RefreshCw,
  Sparkles,
  X,
} from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { toast } from "sonner";

interface BatchSlideGeneratorDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  courseId: string;
  courseTitle?: string;
  modules: OnlineModule[];
  jobsByLessonId: Record<string, LessonMediaJob>;
}

const MAX_BATCH_LESSONS = 20;
const MAX_DOCX_BYTES = 15 * 1024 * 1024;
const DOCX_ACCEPT =
  ".docx,application/vnd.openxmlformats-officedocument.wordprocessingml.document";

const QUICK_CUSTOM_PROMPTS = [
  "Ngôn ngữ Tiếng Việt, thuật ngữ kỹ thuật giữ nguyên tiếng Anh. Có sơ đồ minh họa và key takeaway.",
  "Concise executive slides with real-world examples and clear key takeaways.",
];

function computeSmartSlideCount(lesson: OnlineLesson): number {
  const minutes = lesson.durationMinutes || 10;
  return Math.min(12, Math.max(4, Math.round(minutes / 2)));
}

function clampSlideCount(value: number): number {
  if (!Number.isFinite(value)) return 6;
  return Math.min(20, Math.max(2, Math.round(value)));
}

function isLessonCompleted(
  lesson: OnlineLesson,
  job?: LessonMediaJob,
): boolean {
  if (job?.status === "SUCCEEDED" && (job.slideDeck?.length ?? 0) > 0) {
    return true;
  }
  return (lesson.slides?.length ?? 0) > 0 && !job;
}

function renderJobStatusBadge(lesson: OnlineLesson, job?: LessonMediaJob) {
  if (job?.status === "QUEUED") {
    return (
      <Badge
        variant="outline"
        className="border-amber-300 bg-amber-50 text-[11px] text-amber-800"
      >
        Queued
      </Badge>
    );
  }
  if (job?.status === "RUNNING") {
    return (
      <Badge
        variant="outline"
        className="border-blue-300 bg-blue-50 text-[11px] text-blue-700"
      >
        <Loader2 className="mr-1 h-3 w-3 animate-spin" />
        Generating {job.progressPercent ?? 0}%
      </Badge>
    );
  }
  if (job?.status === "SUCCEEDED") {
    const count = job.slideDeck?.length ?? lesson.slides?.length ?? 0;
    return (
      <Badge
        variant="outline"
        className="border-emerald-300 bg-emerald-50 text-[11px] text-emerald-700"
      >
        <CheckCircle2 className="mr-1 h-3 w-3" />
        Ready ({count} slides)
      </Badge>
    );
  }
  if (job?.status === "FAILED") {
    return (
      <Badge
        variant="outline"
        title={job.errorMessage || "Slide generation failed"}
        className="border-rose-300 bg-rose-50 text-[11px] text-rose-700"
      >
        <AlertCircle className="mr-1 h-3 w-3" />
        Failed
      </Badge>
    );
  }
  if (lesson.slides?.length) {
    return (
      <Badge
        variant="outline"
        className="border-emerald-300 bg-emerald-50 text-[11px] text-emerald-700"
      >
        {lesson.slides.length} slides
      </Badge>
    );
  }
  return (
    <Badge
      variant="outline"
      className="border-slate-200 bg-slate-50 text-[11px] text-slate-600"
    >
      No slides
    </Badge>
  );
}

export function BatchSlideGeneratorDialog({
  open,
  onOpenChange,
  courseId,
  courseTitle,
  modules,
  jobsByLessonId,
}: BatchSlideGeneratorDialogProps) {
  const { trackJobs } = useSlideGenerationQueue();
  const batchMutation = useBatchGenerateSlidesMutation();
  const { data: courseOutlines = [] } = useCourseOutlinesQuery(courseId, open);
  const uploadDocxMutation = useUploadCourseDocxOutlineMutation(courseId);

  const sharedInputRef = useRef<HTMLInputElement | null>(null);
  const lessonInputRef = useRef<HTMLInputElement | null>(null);
  const pendingLessonIdRef = useRef<string | null>(null);

  const slideGroups = useMemo(() => {
    return [...modules]
      .sort((a, b) => a.order - b.order)
      .map((mod) => ({
        module: mod,
        lessons: [...mod.lessons]
          .sort((a, b) => a.order - b.order)
          .filter((lesson) => lesson.type === "SLIDE"),
      }))
      .filter((group) => group.lessons.length > 0);
  }, [modules]);

  const allSlideEntries = useMemo(
    () =>
      slideGroups.flatMap((group) =>
        group.lessons.map((lesson) => ({
          module: group.module,
          lesson,
        })),
      ),
    [slideGroups],
  );

  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [slideCounts, setSlideCounts] = useState<Record<string, number>>({});
  const [defaultSlideCount, setDefaultSlideCount] = useState<number>(6);
  const [templateId, setTemplateId] = useState<string | undefined>(undefined);
  const [aspectRatio, setAspectRatio] = useState<SlideAspectRatio>("LANDSCAPE_16_9");
  const [sharedOutlineId, setSharedOutlineId] = useState<string | undefined>(
    undefined,
  );
  const [outlineMode, setOutlineMode] =
    useState<OutlineUsageMode>("GUIDE_AND_RESEARCH");
  const [lessonOutlineIdMap, setLessonOutlineIdMap] = useState<
    Record<string, string | undefined>
  >({});
  const [uploadedOutlineCache, setUploadedOutlineCache] = useState<
    Record<string, LessonOutline>
  >({});
  const [uploadingTarget, setUploadingTarget] = useState<string | null>(null);
  const [customPrompt, setCustomPrompt] = useState("");
  const [voiceId, setVoiceId] = useState<string>(TTS_VOICE_OPTIONS[0].id);

  const allOutlinesById = useMemo(() => {
    const map: Record<string, LessonOutline> = {};
    for (const o of courseOutlines) {
      map[o.id] = o;
    }
    for (const [id, o] of Object.entries(uploadedOutlineCache)) {
      map[id] = o;
    }
    return map;
  }, [courseOutlines, uploadedOutlineCache]);

  const sharedOutlines = useMemo(
    () =>
      Object.values(allOutlinesById).filter((o) => o.lessonId == null),
    [allOutlinesById],
  );

  const latestOutlineByLessonId = useMemo(() => {
    const map: Record<string, LessonOutline> = {};
    for (const o of Object.values(allOutlinesById)) {
      if (o.lessonId != null) {
        const key = String(o.lessonId);
        if (!map[key]) {
          map[key] = o;
        }
      }
    }
    return map;
  }, [allOutlinesById]);

  useEffect(() => {
    if (!open) return;

    const initialCounts: Record<string, number> = {};
    const missingIds: string[] = [];

    for (const { lesson } of allSlideEntries) {
      initialCounts[lesson.id] = computeSmartSlideCount(lesson);
      if (!isLessonCompleted(lesson, jobsByLessonId[lesson.id])) {
        missingIds.push(lesson.id);
      }
    }

    setSlideCounts(initialCounts);
    setSelectedIds(missingIds.slice(0, MAX_BATCH_LESSONS));
  }, [open]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (!open) return;
    if (sharedOutlines.length > 0 && !sharedOutlineId) {
      setSharedOutlineId(sharedOutlines[0].id);
    }
    setLessonOutlineIdMap((prev) => {
      let changed = false;
      const next = { ...prev };
      for (const { lesson } of allSlideEntries) {
        if (next[lesson.id] === undefined && latestOutlineByLessonId[lesson.id]) {
          next[lesson.id] = latestOutlineByLessonId[lesson.id].id;
          changed = true;
        }
      }
      return changed ? next : prev;
    });
  }, [open, sharedOutlines, latestOutlineByLessonId, allSlideEntries, sharedOutlineId]);

  const activeJobs = useMemo(
    () =>
      allSlideEntries
        .map(({ lesson }) => jobsByLessonId[lesson.id])
        .filter((job): job is LessonMediaJob => Boolean(job)),
    [allSlideEntries, jobsByLessonId],
  );

  const activeCount = activeJobs.filter(
    (j) => j.status === "QUEUED" || j.status === "RUNNING",
  ).length;
  const succeededCount = activeJobs.filter((j) => j.status === "SUCCEEDED").length;
  const failedEntries = allSlideEntries.filter(
    ({ lesson }) => jobsByLessonId[lesson.id]?.status === "FAILED",
  );

  const toggleLesson = (lessonId: string) => {
    setSelectedIds((prev) =>
      prev.includes(lessonId)
        ? prev.filter((id) => id !== lessonId)
        : [...prev, lessonId],
    );
  };

  const handleSelectMissing = () => {
    const missing = allSlideEntries
      .filter(({ lesson }) => !isLessonCompleted(lesson, jobsByLessonId[lesson.id]))
      .map(({ lesson }) => lesson.id);
    setSelectedIds(missing);
  };

  const handleSelectAll = () => {
    setSelectedIds(allSlideEntries.map(({ lesson }) => lesson.id));
  };

  const handleClearSelection = () => {
    setSelectedIds([]);
  };

  const handleApplyDefaultCountToSelected = () => {
    const safeCount = clampSlideCount(defaultSlideCount);
    setDefaultSlideCount(safeCount);
    setSlideCounts((prev) => {
      const next = { ...prev };
      for (const id of selectedIds) {
        next[id] = safeCount;
      }
      return next;
    });
  };

  const handleDocxUpload = async (file: File, targetLessonId?: string) => {
    if (!file.name.toLowerCase().endsWith(".docx")) {
      toast.error("Only .docx Word files are supported.");
      return;
    }
    if (file.size > MAX_DOCX_BYTES) {
      toast.error("DOCX file exceeds 15 MB limit.");
      return;
    }
    const targetKey = targetLessonId ?? "__shared__";
    setUploadingTarget(targetKey);
    try {
      const created = await uploadDocxMutation.mutateAsync({
        file,
        lessonId: targetLessonId,
      });
      setUploadedOutlineCache((prev) => ({ ...prev, [created.id]: created }));
      if (targetLessonId) {
        setLessonOutlineIdMap((prev) => ({
          ...prev,
          [targetLessonId]: created.id,
        }));
        const suggestionHint = created.suggestedSlideCount
          ? ` (DOCX gợi ý ~${created.suggestedSlideCount} slides — số slide bạn chọn vẫn giữ nguyên)`
          : "";
        toast.success(`Attached "${created.originalFilename}" to lesson${suggestionHint}.`);
      } else {
        setSharedOutlineId(created.id);
        toast.success(
          `Uploaded shared course knowledge "${created.originalFilename}".`,
        );
      }
    } catch (error) {
      const msg =
        error instanceof Error
          ? error.message
          : "Failed to upload .docx knowledge file.";
      toast.error(msg);
    } finally {
      setUploadingTarget(null);
    }
  };

  const hasAnyOutline =
    Boolean(sharedOutlineId) ||
    allSlideEntries.some(({ lesson }) => Boolean(lessonOutlineIdMap[lesson.id]));

  const buildPayloadLessons = (
    targetEntries: typeof allSlideEntries,
  ): BatchSlideLessonItem[] =>
    targetEntries.map(({ module: mod, lesson }) => {
      const dedicatedOutlineId = lessonOutlineIdMap[lesson.id];
      return {
        lessonId: lesson.id,
        topicPrompt: lesson.title.trim(),
        objectives: `${mod.title}: ${lesson.summary?.trim() || lesson.title}`.slice(
          0,
          1500,
        ),
        slideCount: clampSlideCount(
          slideCounts[lesson.id] ?? computeSmartSlideCount(lesson),
        ),
        ...(dedicatedOutlineId ? { outlineId: dedicatedOutlineId } : {}),
      };
    });

  const runBatchForEntries = async (targetEntries: typeof allSlideEntries) => {
    if (targetEntries.length === 0) return;
    if (targetEntries.length > MAX_BATCH_LESSONS) {
      toast.error(
        `Please select at most ${MAX_BATCH_LESSONS} slide lessons per batch.`,
      );
      return;
    }

    try {
      const result = await batchMutation.mutateAsync({
        courseId,
        templateId,
        aspectRatio,
        ...(sharedOutlineId ? { sharedOutlineId } : {}),
        ...(hasAnyOutline ? { outlineMode } : {}),
        customPrompt: customPrompt.trim() || undefined,
        voiceId,
        lessons: buildPayloadLessons(targetEntries),
      });

      if (result.jobs?.length) {
        const titleByLessonId = new Map(
          targetEntries.map(({ lesson }) => [lesson.id, lesson.title]),
        );
        trackJobs(
          result.jobs.map((job) => ({
            jobId: job.id,
            courseId: job.courseId || courseId,
            lessonId: job.lessonId,
            lessonTitle:
              titleByLessonId.get(job.lessonId) ||
              job.topicPrompt ||
              `Lesson #${job.lessonId}`,
            courseTitle,
            status: job.status,
            progressPercent: job.progressPercent,
            statusMessage: job.statusMessage,
            errorMessage: job.errorMessage,
            slideCount: job.slideDeck?.length || undefined,
            updatedAt: job.updatedAt,
          })),
        );
      }

      if (result.skippedActiveCount > 0) {
        toast.success(
          `Queued ${result.queuedCount} slide lesson(s) (${result.skippedActiveCount} already running/queued).`,
        );
      } else {
        toast.success(
          `Queued ${result.queuedCount} slide lesson(s) for AI generation.`,
        );
      }
    } catch (error) {
      const msg =
        error instanceof Error
          ? error.message
          : "Failed to enqueue batch slide generation.";
      toast.error(msg);
    }
  };

  const handleGenerateSelected = () => {
    const selectedSet = new Set(selectedIds);
    const targetEntries = allSlideEntries.filter(({ lesson }) =>
      selectedSet.has(lesson.id),
    );
    void runBatchForEntries(targetEntries);
  };

  const handleRetryFailed = () => {
    void runBatchForEntries(failedEntries);
  };

  const exceedsBatchLimit = selectedIds.length > MAX_BATCH_LESSONS;
  const totalSlideCount = allSlideEntries.length;
  const progressPercent =
    totalSlideCount > 0
      ? Math.round((succeededCount / totalSlideCount) * 100)
      : 0;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="flex max-h-[90vh] flex-col gap-0 overflow-hidden p-0 sm:max-w-4xl">
        <DialogHeader className="border-b border-slate-200 px-6 py-4">
          <DialogTitle className="flex items-center gap-2 text-lg">
            <Presentation className="h-5 w-5 text-blue-700" />
            Batch Generate AI Slides ({allSlideEntries.length} Slide Lessons)
          </DialogTitle>
          <DialogDescription>
            Queue AI slide deck generation across multiple SLIDE lessons at once.
            Video, reading, and quiz lessons are excluded here.
          </DialogDescription>
        </DialogHeader>

        <div className="flex-1 space-y-5 overflow-y-auto px-6 py-4">
          {allSlideEntries.length === 0 ? (
            <div className="rounded-lg border border-dashed border-slate-300 bg-slate-50 py-10 text-center">
              <Layers className="mx-auto mb-2 h-8 w-8 text-slate-400" />
              <p className="text-sm font-medium text-slate-900">
                No SLIDE lessons found in this course
              </p>
              <p className="mt-1 text-xs text-slate-500">
                Add lessons with type &ldquo;AI Slide Deck&rdquo; or generate a
                syllabus containing slide lessons first.
              </p>
            </div>
          ) : (
            <>
              {activeJobs.length > 0 ? (
                <div className="rounded-lg border border-blue-200 bg-blue-50/70 p-3.5">
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                    <div className="flex items-center gap-2 font-medium text-blue-950">
                      {activeCount > 0 ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin text-blue-700" />
                      ) : (
                        <Sparkles className="h-3.5 w-3.5 text-blue-700" />
                      )}
                      <span>
                        Slide Progress: {succeededCount}/{totalSlideCount} ready
                        {activeCount > 0 ? ` • ${activeCount} running/queued` : ""}
                        {failedEntries.length > 0
                          ? ` • ${failedEntries.length} failed`
                          : ""}
                      </span>
                    </div>
                    {failedEntries.length > 0 ? (
                      <Button
                        type="button"
                        size="xs"
                        variant="outline"
                        disabled={batchMutation.isPending}
                        onClick={handleRetryFailed}
                        className="border-rose-300 bg-white text-rose-700 hover:bg-rose-50"
                      >
                        <RefreshCw className="mr-1 h-3 w-3" />
                        Retry Failed ({failedEntries.length})
                      </Button>
                    ) : null}
                  </div>
                  <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-blue-200/80">
                    <div
                      className="h-full rounded-full bg-blue-700 transition-all"
                      style={{ width: `${progressPercent}%` }}
                    />
                  </div>
                </div>
              ) : null}

              <div className="grid gap-4 rounded-lg border border-slate-200 bg-slate-50/70 p-4 md:grid-cols-2">
                <div className="space-y-3">
                  <div className="space-y-1.5 rounded-md border border-slate-200 bg-white p-2.5">
                    <Label className="text-xs font-medium text-slate-700">
                      Slide Orientation / Ratio
                    </Label>
                    <div className="grid grid-cols-3 gap-1.5">
                      {([
                        { value: "LANDSCAPE_16_9", label: "16:9 Ngang" },
                        { value: "PORTRAIT_9_16", label: "9:16 Dọc" },
                        { value: "PORTRAIT_4_5", label: "4:5 Dọc" },
                      ] as const).map((opt) => (
                        <button
                          key={opt.value}
                          type="button"
                          disabled={batchMutation.isPending}
                          onClick={() => {
                            setAspectRatio(opt.value);
                            if (templateId) {
                              setTemplateId(undefined);
                            }
                          }}
                          className={`rounded border px-2 py-1 text-xs font-medium transition-colors ${
                            aspectRatio === opt.value
                              ? "border-blue-600 bg-blue-50 text-blue-900"
                              : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
                          }`}
                        >
                          {opt.label}
                        </button>
                      ))}
                    </div>
                  </div>
                  <PptxTemplateSelector
                    courseId={courseId}
                    selectedTemplateId={templateId}
                    aspectRatio={aspectRatio}
                    disabled={batchMutation.isPending}
                    onSelectTemplate={(tpl) => {
                      setTemplateId(tpl?.id);
                      if (tpl) {
                        const isPort = tpl.pageHeight > tpl.pageWidth;
                        setAspectRatio(
                          isPort
                            ? tpl.pageHeight / tpl.pageWidth >= 1.5
                              ? "PORTRAIT_9_16"
                              : "PORTRAIT_4_5"
                            : "LANDSCAPE_16_9",
                        );
                      }
                    }}
                  />

                  <div className="space-y-1.5 rounded-md border border-slate-200 bg-white p-2.5">
                    <div className="flex items-center justify-between gap-2">
                      <Label
                        htmlFor="batch-shared-outline-select"
                        className="text-xs font-medium text-slate-700"
                      >
                        Shared Course Knowledge (.docx, Optional)
                      </Label>
                      <Button
                        type="button"
                        size="xs"
                        variant="outline"
                        disabled={
                          batchMutation.isPending || uploadingTarget === "__shared__"
                        }
                        onClick={() => sharedInputRef.current?.click()}
                      >
                        {uploadingTarget === "__shared__" ? (
                          <Loader2 className="mr-1 h-3 w-3 animate-spin" />
                        ) : (
                          <FileUp className="mr-1 h-3 w-3" />
                        )}
                        Import Course .docx
                      </Button>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <select
                        id="batch-shared-outline-select"
                        value={sharedOutlineId ?? ""}
                        onChange={(e) =>
                          setSharedOutlineId(e.target.value || undefined)
                        }
                        className="h-8 flex-1 rounded-md border border-slate-200 bg-white px-2 text-xs"
                      >
                        <option value="">
                          None (Only per-lesson .docx or AI prompt)
                        </option>
                        {sharedOutlines.map((o) => (
                          <option key={o.id} value={o.id}>
                            {o.originalFilename} ({o.wordCount} words)
                          </option>
                        ))}
                      </select>
                      {sharedOutlineId ? (
                        <Button
                          type="button"
                          size="icon-xs"
                          variant="ghost"
                          aria-label="Clear shared course .docx"
                          onClick={() => setSharedOutlineId(undefined)}
                        >
                          <X className="h-3.5 w-3.5 text-slate-500" />
                        </Button>
                      ) : null}
                    </div>
                    {hasAnyOutline ? (
                      <div className="flex items-center justify-between gap-2 pt-0.5">
                        <Label
                          htmlFor="batch-outline-mode"
                          className="text-[11px] text-slate-500"
                        >
                          DOCX Mode
                        </Label>
                        <select
                          id="batch-outline-mode"
                          value={outlineMode}
                          onChange={(e) =>
                            setOutlineMode(e.target.value as OutlineUsageMode)
                          }
                          className="h-7 rounded border border-slate-200 bg-slate-50 px-2 text-[11px] text-slate-700"
                        >
                          <option value="GUIDE_AND_RESEARCH">
                            Guide &amp; Research (Enrich with examples)
                          </option>
                          <option value="STRICT_DOCX">
                            Strict DOCX (Stick strictly to file)
                          </option>
                        </select>
                      </div>
                    ) : null}
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <div className="space-y-1">
                      <Label
                        htmlFor="batch-default-slides"
                        className="text-xs font-medium text-slate-700"
                      >
                        Default Slides (2–20)
                      </Label>
                      <div className="flex items-center gap-1.5">
                        <Input
                          id="batch-default-slides"
                          type="number"
                          min={2}
                          max={20}
                          value={defaultSlideCount}
                          onChange={(e) =>
                            setDefaultSlideCount(Number(e.target.value))
                          }
                          className="h-8 bg-white text-xs"
                        />
                        <Button
                          type="button"
                          size="xs"
                          variant="outline"
                          onClick={handleApplyDefaultCountToSelected}
                          disabled={selectedIds.length === 0}
                        >
                          Apply
                        </Button>
                      </div>
                    </div>

                    <div className="space-y-1">
                      <Label
                        htmlFor="batch-voice-select"
                        className="text-xs font-medium text-slate-700"
                      >
                        Narration Voice
                      </Label>
                      <select
                        id="batch-voice-select"
                        value={voiceId}
                        onChange={(e) => setVoiceId(e.target.value)}
                        className="flex h-8 w-full rounded-md border border-slate-200 bg-white px-2 text-xs"
                      >
                        {TTS_VOICE_OPTIONS.map((v) => (
                          <option key={v.id} value={v.id}>
                            {v.label}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>
                </div>

                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <Label
                      htmlFor="batch-custom-prompt"
                      className="text-xs font-medium text-slate-700"
                    >
                      Shared Custom AI Prompt (Optional)
                    </Label>
                    <span className="text-[11px] text-slate-500">
                      {customPrompt.length}/1000
                    </span>
                  </div>
                  <Textarea
                    id="batch-custom-prompt"
                    rows={3}
                    maxLength={1000}
                    value={customPrompt}
                    onChange={(e) => setCustomPrompt(e.target.value)}
                    placeholder="e.g. Ngôn ngữ Tiếng Việt, thuật ngữ kỹ thuật giữ nguyên tiếng Anh..."
                    className="bg-white text-xs"
                  />
                  <div className="flex flex-wrap gap-1.5">
                    {QUICK_CUSTOM_PROMPTS.map((chip) => (
                      <button
                        key={chip}
                        type="button"
                        onClick={() => setCustomPrompt(chip)}
                        className="rounded border border-slate-200 bg-white px-2 py-0.5 text-[11px] text-slate-600 hover:border-blue-300 hover:text-blue-700"
                      >
                        + {chip.slice(0, 42)}...
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              <div className="space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-semibold uppercase tracking-wide text-slate-600">
                      SLIDE Lessons ({selectedIds.length}/{allSlideEntries.length}{" "}
                      selected)
                    </span>
                    {exceedsBatchLimit ? (
                      <span className="text-xs font-medium text-rose-600">
                        Max {MAX_BATCH_LESSONS} lessons per batch
                      </span>
                    ) : null}
                  </div>
                  <div className="flex flex-wrap items-center gap-1.5">
                    <Button
                      type="button"
                      size="xs"
                      variant="outline"
                      onClick={handleSelectMissing}
                    >
                      Select Missing
                    </Button>
                    <Button
                      type="button"
                      size="xs"
                      variant="outline"
                      onClick={handleSelectAll}
                    >
                      Select All
                    </Button>
                    <Button
                      type="button"
                      size="xs"
                      variant="ghost"
                      onClick={handleClearSelection}
                    >
                      Clear
                    </Button>
                  </div>
                </div>

                <div className="space-y-3">
                  {slideGroups.map(({ module: mod, lessons }) => (
                    <div
                      key={mod.id}
                      className="overflow-hidden rounded-lg border border-slate-200"
                    >
                      <div className="border-b border-slate-200 bg-slate-50 px-3.5 py-2 text-xs font-semibold text-slate-700">
                        {mod.title} ({lessons.length})
                      </div>
                      <div className="divide-y divide-slate-100">
                        {lessons.map((lesson) => {
                          const checked = selectedIds.includes(lesson.id);
                          const job = jobsByLessonId[lesson.id];
                          const count =
                            slideCounts[lesson.id] ??
                            computeSmartSlideCount(lesson);

                          return (
                            <div
                              key={lesson.id}
                              className="flex flex-wrap items-center justify-between gap-3 px-3.5 py-2.5 hover:bg-slate-50/70"
                            >
                              <div className="flex min-w-0 flex-1 items-start gap-2.5">
                                <Checkbox
                                  id={`batch-slide-lesson-${lesson.id}`}
                                  checked={checked}
                                  onCheckedChange={() => toggleLesson(lesson.id)}
                                  className="mt-0.5"
                                />
                                <div className="min-w-0 flex-1">
                                  <label
                                    htmlFor={`batch-slide-lesson-${lesson.id}`}
                                    className="block cursor-pointer truncate text-sm font-medium text-slate-900"
                                  >
                                    {lesson.title}
                                  </label>
                                  {lesson.summary ? (
                                    <p className="truncate text-xs text-slate-500">
                                      {lesson.summary}
                                    </p>
                                  ) : null}
                                  {job?.status === "FAILED" && job.errorMessage ? (
                                    <p className="mt-0.5 truncate text-[11px] text-rose-600">
                                      {job.errorMessage}
                                    </p>
                                  ) : null}
                                </div>
                              </div>

                              <div className="flex flex-wrap shrink-0 items-center gap-2">
                                {(() => {
                                  const dedicatedId = lessonOutlineIdMap[lesson.id];
                                  const dedicatedDoc = dedicatedId
                                    ? allOutlinesById[dedicatedId]
                                    : undefined;
                                  const isUploading = uploadingTarget === lesson.id;

                                  if (dedicatedId) {
                                    return (
                                      <span className="inline-flex items-center gap-1 rounded-md border border-emerald-300 bg-emerald-50 px-1.5 py-0.5 text-[11px] text-emerald-800">
                                        <FileText className="h-3 w-3 shrink-0" />
                                        <span
                                          className="max-w-[110px] truncate"
                                          title={
                                            dedicatedDoc?.originalFilename ??
                                            "Dedicated .docx"
                                          }
                                        >
                                          {dedicatedDoc?.originalFilename ??
                                            "Lesson .docx"}
                                        </span>
                                        <button
                                          type="button"
                                          aria-label={`Remove .docx from ${lesson.title}`}
                                          onClick={() =>
                                            setLessonOutlineIdMap((prev) => ({
                                              ...prev,
                                              [lesson.id]: undefined,
                                            }))
                                          }
                                          className="rounded hover:bg-emerald-200/70"
                                        >
                                          <X className="h-3 w-3" />
                                        </button>
                                      </span>
                                    );
                                  }

                                  return (
                                    <div className="flex items-center gap-1">
                                      {sharedOutlineId ? (
                                        <Badge
                                          variant="outline"
                                          className="border-indigo-200 bg-indigo-50 text-[10px] text-indigo-700"
                                        >
                                          Course .docx
                                        </Badge>
                                      ) : null}
                                      <Button
                                        type="button"
                                        size="xs"
                                        variant="outline"
                                        disabled={
                                          batchMutation.isPending || isUploading
                                        }
                                        title={
                                          sharedOutlineId
                                            ? "Upload dedicated .docx to override shared course file"
                                            : "Upload .docx knowledge file for this lesson"
                                        }
                                        onClick={() => {
                                          pendingLessonIdRef.current = lesson.id;
                                          lessonInputRef.current?.click();
                                        }}
                                      >
                                        {isUploading ? (
                                          <Loader2 className="mr-1 h-3 w-3 animate-spin" />
                                        ) : (
                                          <FileUp className="mr-1 h-3 w-3" />
                                        )}
                                        .docx
                                      </Button>
                                    </div>
                                  );
                                })()}

                                {renderJobStatusBadge(lesson, job)}

                                <div className="flex items-center gap-1">
                                  <Label
                                    htmlFor={`batch-slide-count-${lesson.id}`}
                                    className="text-[11px] text-slate-500"
                                  >
                                    Slides
                                  </Label>
                                  <Input
                                    id={`batch-slide-count-${lesson.id}`}
                                    type="number"
                                    min={2}
                                    max={20}
                                    value={count}
                                    onChange={(e) =>
                                      setSlideCounts((prev) => ({
                                        ...prev,
                                        [lesson.id]: clampSlideCount(
                                          Number(e.target.value),
                                        ),
                                      }))
                                    }
                                    className="h-7 w-14 px-1.5 text-center text-xs"
                                  />
                                </div>

                                <Button
                                  asChild
                                  type="button"
                                  size="xs"
                                  variant="outline"
                                >
                                  <Link
                                    to={`/ai-slide-studio?courseId=${courseId}&lessonId=${lesson.id}`}
                                  >
                                    <ExternalLink className="mr-1 h-3 w-3" />
                                    Slide Studio
                                  </Link>
                                </Button>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </>
          )}
        </div>

        <input
          ref={sharedInputRef}
          type="file"
          accept={DOCX_ACCEPT}
          aria-label="Upload shared course .docx file"
          className="hidden"
          onChange={(e) => {
            const file = e.target.files?.[0];
            e.target.value = "";
            if (file) {
              void handleDocxUpload(file);
            }
          }}
        />
        <input
          ref={lessonInputRef}
          type="file"
          accept={DOCX_ACCEPT}
          aria-label="Upload lesson .docx file"
          className="hidden"
          onChange={(e) => {
            const file = e.target.files?.[0];
            const targetLessonId = pendingLessonIdRef.current;
            pendingLessonIdRef.current = null;
            e.target.value = "";
            if (file && targetLessonId) {
              void handleDocxUpload(file, targetLessonId);
            }
          }}
        />

        <DialogFooter className="border-t border-slate-200 px-6 py-3.5">
          <Button
            type="button"
            variant="outline"
            onClick={() => onOpenChange(false)}
          >
            Close
          </Button>
          <Button
            type="button"
            disabled={
              allSlideEntries.length === 0 ||
              selectedIds.length === 0 ||
              exceedsBatchLimit ||
              batchMutation.isPending
            }
            onClick={handleGenerateSelected}
            className="bg-blue-700 text-white hover:bg-blue-800"
          >
            {batchMutation.isPending ? (
              <>
                <Loader2 className="mr-1.5 h-4 w-4 animate-spin" />
                Queueing...
              </>
            ) : (
              <>
                <Sparkles className="mr-1.5 h-4 w-4" />
                Generate Slides for {selectedIds.length} Lesson
                {selectedIds.length === 1 ? "" : "s"}
              </>
            )}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
