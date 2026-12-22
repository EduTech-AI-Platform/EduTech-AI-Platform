import { isPromptVideoJob, type LessonMediaJob } from "@/features/coursemanagement/types/lesson-media.types";
import { useSlideGenerationQueue } from "@/features/coursemanagement/context/SlideGenerationQueueContext";
import type {
  NarrationLanguage,
  OutlineUsageMode,
  SlideAspectRatio,
} from "@/features/coursemanagement/types/slide-studio.types";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { onlineCourseKeys } from "@/features/coursemanagement/hooks/useOnlineCourses";
import {
  buildTranscriptFromSlides,
  lessonMediaApi,
  TTS_VOICE_OPTIONS,
  shouldUseMockMediaAdapter,
  transcriptFromCues,
} from "@/features/coursemanagement/api/lesson-media.api";
import { LessonVideoPlayer } from "@/features/coursemanagement/components/online-course/LessonVideoPlayer";
import { PromptVideoPreview, PromptVideoStudio } from "@/features/coursemanagement/components/online-course-studio/PromptVideoStudio";
import { DocxOutlineUploader } from "@/features/coursemanagement/components/online-course-studio/DocxOutlineUploader";
import { KnowledgeDocumentPicker } from "@/features/coursemanagement/components/online-course-studio/KnowledgeDocumentPicker";
import { PptxTemplateSelector } from "@/features/coursemanagement/components/online-course-studio/PptxTemplateSelector";
import { SlideReviewCanvasEditor } from "@/features/coursemanagement/components/online-course-studio/SlideReviewCanvasEditor";
import { useCourseKnowledgeLinksQuery } from "@/features/coursemanagement/hooks/useKnowledgeDocuments";
import { normalizeCitation } from "@/features/coursemanagement/types/knowledge-base.types";
import {
  useComposeLessonVideoMutation,
  useExportSlideImagesMutation,
  useGenerateAiSlidesMutation,
  usePromptVideoMutation,
  type PromptVideoAction,
  useLessonMediaJobQuery,
  useRegenerateSlidesMutation,
  useUpdateDeckSlidesMutation,
  useMediaVersionsQuery,
  useRollbackMediaMutation,
} from "@/features/coursemanagement/hooks/useOnlineCourses";
import type {
  OnlineLesson,
  OnlineSlideItem,
  OnlineTranscriptCue,
} from "@/features/coursemanagement/types/online-course.types";
import { downloadPptxFile } from "@/features/coursemanagement/utils/pptx-exporter.utils";
import {
  speakNarration,
  stopNarration,
} from "@/features/coursemanagement/utils/speech-tts.utils";
import { Badge } from "@/shared/components/ui/badge";
import { Button } from "@/shared/components/ui/button";
import { Checkbox } from "@/shared/components/ui/checkbox";
import { Input } from "@/shared/components/ui/input";
import { Label } from "@/shared/components/ui/label";
import { Textarea } from "@/shared/components/ui/textarea";
import { cn } from "@/shared/lib/utils";
import {
  AlertCircle,
  BookOpen,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  Download,
  FileText,
  Film,
  Image as ImageIcon,
  LayoutTemplate,
  Mic,
  PanelRightClose,
  PanelRightOpen,
  Presentation,
  RefreshCw,
  Save,
  Sparkles,
  Square,
  Type,
  Volume2,
  Wand2,
} from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { toast } from "sonner";

const slideContent = (slide: OnlineSlideItem) => JSON.stringify([
  slide.id,slide.title,slide.subtitle ?? "",slide.bullets,slide.narrationScript,slide.visualHint ?? "",
]);

interface StudioCollapsibleSectionProps {
  title: string;
  icon: React.ReactNode;
  badge?: string | null;
  open: boolean;
  onToggle: () => void;
  children: React.ReactNode;
}

function StudioCollapsibleSection({
  title,
  icon,
  badge,
  open,
  onToggle,
  children,
}: StudioCollapsibleSectionProps) {
  return (
    <div className="overflow-hidden rounded-md border border-slate-200 bg-white">
      <button
        type="button"
        aria-expanded={open}
        onClick={onToggle}
        className="flex w-full items-center justify-between gap-2 bg-slate-50/80 px-2.5 py-2 text-left transition-colors hover:bg-slate-100/80"
      >
        <span className="flex min-w-0 items-center gap-1.5 text-xs font-semibold text-slate-800">
          {icon}
          <span className="truncate">{title}</span>
        </span>
        <span className="flex shrink-0 items-center gap-1.5">
          {badge ? (
            <Badge
              variant="outline"
              className="border-blue-200 bg-blue-50 px-1.5 py-0 text-[10px] font-medium text-blue-700"
            >
              {badge}
            </Badge>
          ) : null}
          {open ? (
            <ChevronDown className="h-3.5 w-3.5 text-slate-500" />
          ) : (
            <ChevronRight className="h-3.5 w-3.5 text-slate-500" />
          )}
        </span>
      </button>
      <div className={cn("border-t border-slate-100 p-2.5", !open && "hidden")}>
        {children}
      </div>
    </div>
  );
}

interface AiLessonMediaStudioProps {
  mode: "slides" | "video";
  requestedDeckId?: string;
  courseId: string;
  lessonId: string;
  initialTopic: string;
  initialObjectives?: string;
  initialSlides: OnlineSlideItem[];
  initialVoiceId?: string;
  onApplyToLesson: (payload: {
    slides: OnlineSlideItem[];
    transcript: OnlineTranscriptCue[];
    estimatedMinutes: number;
    voiceId: string;
    mediaVersion: number;
    videoUrl?: string;
  }) => void | Promise<void>;
}

export function AiLessonMediaStudio({
  mode,
  requestedDeckId,
  courseId,
  lessonId,
  initialTopic,
  initialObjectives,
  initialSlides,
  initialVoiceId,
  onApplyToLesson,
}: AiLessonMediaStudioProps) {
  const videoStudio = mode === "video";
  const {data: latestJob, isLoading, isError} = useLessonMediaJobQuery(courseId, lessonId);
  const [source, setSource] = useState<"slides" | "prompt">();
  const latestIsPrompt = isPromptVideoJob(latestJob);
  const freestyle = videoStudio && (source ? source === "prompt" : latestIsPrompt);
  const needsSavedDeck = latestIsPrompt && !freestyle;
  const savedDeck = useQuery({queryKey: [...onlineCourseKeys.mediaJob(courseId, lessonId), "saved-slides", latestJob?.id],
    queryFn: () => lessonMediaApi.getSavedSlideDeck(courseId, lessonId), enabled: needsSavedDeck});
  const mediaJob = needsSavedDeck ? savedDeck.data : freestyle && !latestIsPrompt ? null : latestJob;
  const canEditSlides = !videoStudio;
  const { trackJobs } = useSlideGenerationQueue();
  const trackVideoJob = (videoJob: LessonMediaJob) => {
    trackJobs([
      {
        jobId: videoJob.id,
        kind: "VIDEO",
        courseId,
        lessonId,
        lessonTitle: initialTopic || videoJob.topicPrompt || "Lesson video",
        step: videoJob.step,
        stage: videoJob.stage,
        status: videoJob.status,
        progressPercent: videoJob.progressPercent,
        statusMessage: videoJob.statusMessage,
        errorMessage: videoJob.errorMessage,
        videoDurationSeconds: videoJob.videoDurationSeconds,
        updatedAt: videoJob.updatedAt,
      },
    ]);
  };
  const promptMutation = usePromptVideoMutation(courseId, lessonId, {
    onEnqueued: (queuedJob) => trackVideoJob(queuedJob),
  });
  const generateMutation = useGenerateAiSlidesMutation();
  const updateDeckMutation = useUpdateDeckSlidesMutation();
  const exportImagesMutation = useExportSlideImagesMutation();
  const composeMutation = useComposeLessonVideoMutation();
  const regenerateMutation = useRegenerateSlidesMutation();
  const rollbackMutation = useRollbackMediaMutation();
  const versionsQuery = useMediaVersionsQuery(videoStudio ? (latestJob?.deckId ?? mediaJob?.deckId) : undefined);
  const queryClient = useQueryClient();
  const [previewVideoUrl, setPreviewVideoUrl] = useState<string>();
  const [showSidePanel, setShowSidePanel] = useState(true);
  const [openSections, setOpenSections] = useState({
    topic: true,
    template: false,
    outline: false,
    knowledge: false,
    customPrompt: false,
  });
  const allSectionsOpen = Object.values(openSections).every(Boolean);
  const toggleSection = (key: keyof typeof openSections) => {
    setOpenSections((prev) => ({ ...prev, [key]: !prev[key] }));
  };
  const toggleAllSections = () => {
    const next = !allSectionsOpen;
    setOpenSections({
      topic: next,
      template: next,
      outline: next,
      knowledge: next,
      customPrompt: next,
    });
  };
  const busy = promptMutation.isPending || generateMutation.isPending || updateDeckMutation.isPending || exportImagesMutation.isPending
    || composeMutation.isPending || regenerateMutation.isPending || rollbackMutation.isPending
    || latestJob?.status === "QUEUED" || latestJob?.status === "RUNNING";
  useEffect(() => {
    if (mediaJob?.syncStatus === "SYNCED") void queryClient.invalidateQueries({queryKey: onlineCourseKeys.all});
  }, [mediaJob?.syncStatus, queryClient]);

  const [topicPrompt, setTopicPrompt] = useState(
    mediaJob?.topicPrompt || initialTopic || "Microservice Architecture",
  );
  const [objectives, setObjectives] = useState(
    mediaJob?.objectives ||
      initialObjectives ||
      "Explain core design principles; highlight reliability checks; summarize practical takeaways",
  );
  const [customPrompt, setCustomPrompt] = useState("");
  const [narrationLanguage, setNarrationLanguage] = useState<NarrationLanguage | "">("");
  const [aspectRatio, setAspectRatio] = useState<SlideAspectRatio>("LANDSCAPE_16_9");
  const [slideCount, setSlideCount] = useState(4);
  const [templateSelection, setTemplateSelection] = useState<string | null>();
  const [outlineSelection, setOutlineSelection] = useState<string | null>();
  const [outlineModeSelection, setOutlineMode] = useState<OutlineUsageMode>();
  const selectedTemplateId = templateSelection === undefined ? mediaJob?.templateId : templateSelection ?? undefined;
  const selectedOutlineId = outlineSelection === undefined ? mediaJob?.outlineId : outlineSelection ?? undefined;
  const outlineMode = outlineModeSelection ?? mediaJob?.outlineMode ?? "GUIDE_AND_RESEARCH";
  const [outlineOverrideText, setOutlineOverrideText] = useState("");
  const [voiceId, setVoiceId] = useState(
    mediaJob?.voiceId || initialVoiceId || TTS_VOICE_OPTIONS[0].id,
  );
  const { data: courseKnowledgeLinks = [] } = useCourseKnowledgeLinksQuery(courseId);
  const [knowledgeDocIds, setKnowledgeDocIds] = useState<string[]>([]);
  const [hasProcessingKbDocs, setHasProcessingKbDocs] = useState(false);
  const prefilledKbRef = useRef(false);
  useEffect(() => {
    if (!prefilledKbRef.current && knowledgeDocIds.length === 0 && courseKnowledgeLinks.length > 0) {
      prefilledKbRef.current = true;
      setKnowledgeDocIds(Array.from(new Set(courseKnowledgeLinks.map((l) => l.document_id))));
    }
  }, [courseKnowledgeLinks, knowledgeDocIds.length]);
  const [draftSlides, setDraftSlides] = useState<OnlineSlideItem[]>(
    () => [],
  );
  const editorBase = useRef<{deckId?: string; version?: number} | null>(null);
  const expectedDeck = () => editorBase.current ?? {deckId: mediaJob?.deckId,version: mediaJob?.deckVersion ?? mediaJob?.version};
  const acceptJob = (job: LessonMediaJob) => {
    editorBase.current = {deckId: job.deckId,version: job.deckVersion ?? job.version};
    setDraftSlides(job.slideDeck);
  };
  const [activeSlideIndex, setActiveSlideIndex] = useState(0);
  const [selectedSlideIds, setSelectedSlideIds] = useState<string[]>([]);
  const [speakingKey, setSpeakingKey] = useState<string | null>(null);
  const [stageMode, setStageMode] = useState<"slides" | "images" | "video">("slides");
  const [imageObjectUrls, setImageObjectUrls] = useState<Record<string, string>>({});

  const cancelSpeechRef = useRef<(() => void) | null>(null);

  useEffect(() => {
    const assetsWithUrls = (mediaJob?.slideAssets ?? []).filter(
      (asset): asset is typeof asset & { imageUrl: string } =>
        Boolean(asset.imageReady && asset.imageUrl),
    );
    if (assetsWithUrls.length === 0) {
      return;
    }

    let cancelled = false;
    const createdUrls: string[] = [];

    Promise.all(
      assetsWithUrls.map(async (asset) => {
        try {
          const objUrl = await lessonMediaApi.fetchSlideImageObjectUrl(asset.imageUrl);
          createdUrls.push(objUrl);
          return [asset.slideId, objUrl] as const;
        } catch {
          return null;
        }
      }),
    ).then((entries) => {
      if (cancelled) {
        createdUrls.forEach((url) => URL.revokeObjectURL(url));
        return;
      }
      const next: Record<string, string> = {};
      for (const entry of entries) {
        if (entry) {
          next[entry[0]] = entry[1];
        }
      }
      setImageObjectUrls(next);
    });

    return () => {
      cancelled = true;
      createdUrls.forEach((url) => URL.revokeObjectURL(url));
    };
  }, [mediaJob?.slideAssets]);

  useEffect(() => {
    return () => {
      cancelSpeechRef.current?.();
      stopNarration();
    };
  }, []);

  const activeSlides = useMemo(
    () => (canEditSlides && draftSlides.length > 0 ? draftSlides : mediaJob?.slideDeck ?? (freestyle || needsSavedDeck ? [] : initialSlides)),
    [canEditSlides, draftSlides, freestyle, initialSlides, mediaJob?.slideDeck, needsSavedDeck],
  );

  const safeSlideIndex = Math.min(
    activeSlideIndex,
    Math.max(0, activeSlides.length - 1),
  );
  const currentSlide = activeSlides[safeSlideIndex];

  const selectedHistory = versionsQuery.data?.find(version => previewVideoUrl?.includes(version.videoId));
  const historySnapshot = selectedHistory?.snapshot;
  const historicalTimeline = historySnapshot?.rendererVersion === "chromium-timeline-v3";
  const previewLesson: OnlineLesson = useMemo(() => {
    const totalSeconds = activeSlides.reduce(
      (sum, item) => sum + (item.durationSeconds ?? 30),
      0,
    );
    return {
      id: lessonId,
      moduleId: "preview",
      order: 1,
      title: selectedHistory?.snapshot?.title || (freestyle && mediaJob?.topicPrompt) || topicPrompt || initialTopic || "Lecture Video",
      type: "VIDEO",
      durationMinutes: Math.max(1, Math.ceil((selectedHistory?.durationSeconds ?? mediaJob?.videoDurationSeconds ?? totalSeconds) / 60)),
      summary: objectives || "Narrated lecture slides.",
      voiceId: selectedHistory?.voiceId ?? voiceId,
      mediaVersion: selectedHistory?.version ?? mediaJob?.version ?? 1,
      slides: selectedHistory?.snapshot?.slides ?? activeSlides,
      videoUrl: previewVideoUrl ?? mediaJob?.videoUrl,
      transcript: selectedHistory?.snapshot ? transcriptFromCues(selectedHistory.snapshot.transcript) : mediaJob?.transcript ?? buildTranscriptFromSlides(activeSlides),
    };
  }, [
    activeSlides,
    freestyle,
    initialTopic,
    lessonId,
    mediaJob?.version,
    mediaJob?.videoUrl,
    mediaJob?.videoDurationSeconds,
    selectedHistory,
    mediaJob?.transcript,
    mediaJob?.topicPrompt,
    previewVideoUrl,
    objectives,
    topicPrompt,
    voiceId,
  ]);

  const stopAnyVoicePreview = () => {
    cancelSpeechRef.current?.();
    cancelSpeechRef.current = null;
    stopNarration();
    setSpeakingKey(null);
  };

  const handlePlayVoice = (key: string, text: string) => {
    if (speakingKey === key) {
      stopAnyVoicePreview();
      return;
    }
    stopAnyVoicePreview();
    setSpeakingKey(key);
    cancelSpeechRef.current = speakNarration(text, {
      voiceId,
      rate: 1,
      onEnd: () => {
        setSpeakingKey((current) => (current === key ? null : current));
      },
    });
  };

  const handleGenerateSlides = async () => {
    if (!topicPrompt.trim() && !selectedOutlineId) {
      toast.error("Enter a topic prompt or upload a .docx outline first.");
      return;
    }
    stopAnyVoicePreview();
    try {
      const job = await generateMutation.mutateAsync({
        courseId,
        lessonId,
        topicPrompt,
        objectives,
        inputType: "SYSTEM_SLIDES",
        customPrompt: customPrompt.trim() || undefined,
        narrationLanguage: narrationLanguage || undefined,
        aspectRatio,
        templateId: selectedTemplateId,
        outlineId: selectedOutlineId,
        outlineOverrideText: outlineOverrideText.trim() || undefined,
        outlineMode: selectedOutlineId ? outlineMode : undefined,
        slideCount,
        voiceId,
        ...(knowledgeDocIds.length > 0
          ? { useKnowledgeBase: true, knowledgeDocumentIds: knowledgeDocIds }
          : {}),
        onEnqueued: (queuedJob) => {
          trackJobs([
            {
              jobId: queuedJob.id,
              courseId,
              lessonId,
              lessonTitle: topicPrompt.trim() || initialTopic || "Lesson slides",
              status: queuedJob.status,
              progressPercent: queuedJob.progressPercent,
              statusMessage: queuedJob.statusMessage,
              slideCount: queuedJob.slideDeck?.length ?? slideCount,
              updatedAt: queuedJob.updatedAt,
            },
          ]);
        },
      });
      trackJobs([
        {
          jobId: job.id,
          courseId,
          lessonId,
          lessonTitle: topicPrompt.trim() || initialTopic || "Lesson slides",
          status: job.status,
          progressPercent: job.progressPercent,
          statusMessage: job.statusMessage,
          slideCount: job.slideDeck?.length ?? slideCount,
          updatedAt: job.updatedAt,
        },
      ]);
      acceptJob(job);
      setVoiceId(job.voiceId);
      setActiveSlideIndex(0);
      setSelectedSlideIds([]);
      setStageMode("slides");
      toast.success(`Generated ${job.slideDeck.length} slides (${job.pptxFilename})`);
    } catch (err) {
      const apiMsg =
        typeof err === "object" && err !== null && "response" in err
          ? (err as { response?: { data?: { message?: string } } }).response?.data?.message
          : undefined;
      toast.error(
        apiMsg || (err instanceof Error ? err.message : "Failed to generate slides."),
      );
    }
  };

  const handleSaveSlides = async () => {
    if (!mediaJob?.deckId || activeSlides.length === 0) {
      toast.error("Generate slides first before saving.");
      return;
    }
    try {
      const updated = await updateDeckMutation.mutateAsync({
        courseId,
        lessonId,
        deckId: expectedDeck().deckId!,
        version: expectedDeck().version,
        slides: activeSlides,
      });
      acceptJob(updated);
      toast.success(`Saved & re-rendered ${updated.pptxFilename ?? "PPTX"} (v${updated.version})`);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to save slides.");
    }
  };

  const handleExportImages = async () => {
    if (!mediaJob?.deckId) {
      toast.error("Generate slides first before exporting PNG images.");
      return;
    }
    try {
      const exported = await exportImagesMutation.mutateAsync({
        courseId,
        lessonId,
        deckId: mediaJob.deckId,
      });
      setStageMode("images");
      toast.success(
        `Exported & verified ${exported.slideAssets.length} slide image(s) via LibreOffice`,
      );
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Slide image export failed.");
    }
  };

  const handleDownloadPptx = async () => {
    if (activeSlides.length === 0) {
      toast.error("Generate or add slides before exporting PPTX.");
      return;
    }
    if (mediaJob?.deckId && import.meta.env.MODE !== "test" && import.meta.env.VITE_USE_MOCK_MEDIA !== "true") {
      try {
        const filename = await lessonMediaApi.downloadDeckPptx(
          mediaJob.deckId,
          mediaJob.pptxFilename ?? "slides.pptx",
        );
        toast.success(`Downloaded ${filename}`);
        return;
      } catch {
        // fallback below if offline
      }
    }
    const { filename } = downloadPptxFile(topicPrompt || initialTopic, activeSlides);
    toast.success(`Downloaded ${filename}`);
  };

  const handleComposeVideo = async () => {
    if (activeSlides.length === 0) {
      toast.error("Generate slides first.");
      return;
    }
    const invalidNotes = activeSlides.findIndex(slide => !slide.narrationScript.trim()
      || new TextEncoder().encode(slide.narrationScript).length > 5000);
    if (invalidNotes >= 0) {
      toast.error(`Slide ${invalidNotes + 1}: speaker notes are required and must not exceed 5000 UTF-8 bytes.`);
      return;
    }
    stopAnyVoicePreview();
    setPreviewVideoUrl(undefined);
    try {
      const job = await composeMutation.mutateAsync({
        deckId: mediaJob?.deckId,
        version: mediaJob?.deckVersion ?? mediaJob?.version,
        courseId,
        lessonId,
        slides: activeSlides,
        voiceId,
        topicPrompt,
        objectives,
        onEnqueued: trackVideoJob,
      });
      trackVideoJob(job);
      acceptJob(job);
      setStageMode("video");
      if (shouldUseMockMediaAdapter() || job.syncStatus === "SYNCED") await onApplyToLesson({
        slides: job.slideDeck,
        transcript: job.transcript ?? buildTranscriptFromSlides(job.slideDeck),
        estimatedMinutes: Math.max(
          1,
          Math.ceil((job.videoDurationSeconds ?? 120) / 60),
        ),
        voiceId,
        mediaVersion: job.version,
        videoUrl: job.videoUrl,
      });
      toast.success(job.syncStatus === "PENDING" ? "Video ready; course sync pending." : job.syncStatus === "FAILED" ? "Video ready; course sync needs retry." : `Composed video (v${job.version}) & synced to lesson`);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Video composition failed.");
    }
  };

  const handlePromptAction = async (action: PromptVideoAction) => {
    stopAnyVoicePreview();
    setPreviewVideoUrl(undefined);
    try {
      const job = await promptMutation.mutateAsync(action);
      if (action.type !== "feedback") {
        trackVideoJob(job);
      }
      if (job.status !== "SUCCEEDED") return true;
      setStageMode("video");
      if (shouldUseMockMediaAdapter() || job.syncStatus === "SYNCED") await onApplyToLesson({
        slides: job.slideDeck,
        transcript: job.transcript ?? buildTranscriptFromSlides(job.slideDeck),
        estimatedMinutes: Math.max(1, Math.ceil((job.videoDurationSeconds ?? 60) / 60)),
        voiceId: job.voiceId,
        mediaVersion: job.version,
        videoUrl: job.videoUrl,
      });
      toast.success("AI video is ready.");
      return true;
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Prompt video generation failed.");
      return false;
    }
  };

  const handleRegenerateSelected = async () => {
    if (selectedSlideIds.length === 0) {
      toast.error("Select at least one slide to regenerate.");
      return;
    }
    if (!shouldUseMockMediaAdapter() && activeSlides.some((slide,index) => !selectedSlideIds.includes(slide.id)
      && (!mediaJob?.slideDeck[index] || slideContent(slide) !== slideContent(mediaJob.slideDeck[index])))) {
      toast.error("Select every edited slide before regenerating.");return;
    }
    stopAnyVoicePreview();
    setPreviewVideoUrl(undefined);
    try {
      const job = await regenerateMutation.mutateAsync({
        ...expectedDeck(),
        courseId,
        lessonId,
        slideIds: selectedSlideIds,
        voiceId,
        slides: activeSlides,
        onEnqueued: trackVideoJob,
      });
      trackVideoJob(job);
      acceptJob(job);
      if (shouldUseMockMediaAdapter() || job.syncStatus === "SYNCED") await onApplyToLesson({
        slides: job.slideDeck,
        transcript: job.transcript ?? buildTranscriptFromSlides(job.slideDeck),
        estimatedMinutes: Math.max(
          1,
          Math.ceil((job.videoDurationSeconds ?? 120) / 60),
        ),
        voiceId,
        mediaVersion: job.version,
        videoUrl: job.videoUrl,
      });
      toast.success(`Regenerated ${selectedSlideIds.length} slide(s)`);
    } catch {
      toast.error("Could not regenerate selected slides.");
    }
  };

  const updateSlideField = (
    slideId: string,
    patch: Partial<Pick<OnlineSlideItem, "title" | "subtitle" | "narrationScript" | "bullets">>,
  ) => {
    if (!editorBase.current) editorBase.current = expectedDeck();
    setDraftSlides((prev) =>
      (prev.length > 0 ? prev : activeSlides).map((slide) =>
        slide.id === slideId ? { ...slide, ...patch } : slide,
      ),
    );
  };

  const toggleSlideSelection = (slideId: string, checked: boolean) => {
    setSelectedSlideIds((prev) =>
      checked ? [...new Set([...prev, slideId])] : prev.filter((id) => id !== slideId),
    );
  };

  const assetBySlideId = new Map(
    (mediaJob?.slideAssets ?? []).map((asset) => [asset.slideId, asset]),
  );

  const visibleImageUrls = useMemo(() => {
    const readyIds = new Set(
      (mediaJob?.slideAssets ?? [])
        .filter((a) => a.imageReady && a.imageUrl)
        .map((a) => a.slideId),
    );
    const filtered: Record<string, string> = {};
    for (const [slideId, url] of Object.entries(imageObjectUrls)) {
      if (readyIds.has(slideId)) {
        filtered[slideId] = url;
      }
    }
    return filtered;
  }, [imageObjectUrls, mediaJob?.slideAssets]);

  if (isLoading || (needsSavedDeck && savedDeck.isLoading)) return <p role="status">Loading lesson media...</p>;
  if (isError || (needsSavedDeck && savedDeck.isError)) return <p role="alert">Could not load lesson media. Check your access and try again.</p>;
  if (requestedDeckId && requestedDeckId !== (latestJob?.deckId ?? mediaJob?.deckId)) {
    return <p role="alert">This slide deck is unavailable or has been replaced. Reopen the studio from the lesson.</p>;
  }

  return (
    <div
      className={cn(
        "grid gap-5 lg:items-start",
        showSidePanel ? "lg:grid-cols-[minmax(0,1fr)_280px]" : "grid-cols-1",
      )}
    >
      <div className="min-w-0 space-y-4">
        {videoStudio && mediaJob?.syncStatus === "PENDING" ? <p role="status" className="text-sm text-amber-700">Video ready. Syncing to course?</p> : null}
        {videoStudio && mediaJob?.syncStatus === "FAILED" ? <div role="alert" className="text-sm text-red-700">
          Video ready, but course sync failed. <Button variant="outline" size="sm" onClick={async () => {
            try {
              await lessonMediaApi.retrySync(mediaJob.id);
              await queryClient.invalidateQueries({queryKey: onlineCourseKeys.all});
            } catch (error) {toast.error(error instanceof Error ? error.message : "Course sync failed");}
          }}>Retry course sync</Button>
        </div> : null}
        {videoStudio && versionsQuery.data?.length ? <section aria-label="Video version history" className="space-y-2 rounded border p-3">
          <h3 className="text-sm font-semibold">Video versions</h3>
          {versionsQuery.data.map(version => <div key={version.videoId} className="flex flex-wrap items-center gap-2 text-xs">
            <span>v{version.version} ? {version.voiceId} ? {version.durationSeconds.toFixed(2)}s {version.active ? "? Active" : ""}</span>
            <Button variant="outline" size="sm" onClick={() => {setPreviewVideoUrl(`/api/v1/lesson-media/videos/${version.videoId}/stream`);setStageMode("video");}}>Preview</Button>
            <Button variant="outline" size="sm" disabled={busy || version.active || !version.snapshot} onClick={async () => {
              try {
                const job = await rollbackMutation.mutateAsync({courseId,lessonId,deckId: (latestJob?.deckId ?? mediaJob?.deckId)!,version: version.version});
                if (!isPromptVideoJob(job)) acceptJob(job);
                setSource(isPromptVideoJob(job) ? "prompt" : "slides");
                setVoiceId(job.voiceId);setPreviewVideoUrl(undefined);setStageMode("video");
                if (shouldUseMockMediaAdapter() || job.syncStatus === "SYNCED") await onApplyToLesson({slides: job.slideDeck,transcript: job.transcript ?? [],estimatedMinutes: Math.max(1,Math.ceil((job.videoDurationSeconds ?? 1)/60)),voiceId: job.voiceId,mediaVersion: job.version,videoUrl: job.videoUrl});
                toast.success("Restored video version.");
              } catch (error) {toast.error(error instanceof Error ? error.message : "Restore failed");}
            }}>Restore</Button>
          </div>)}
        </section> : null}
        {!freestyle && <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 pb-3">
          <div className="inline-flex rounded-md border border-slate-200 bg-slate-50 p-0.5">
            <button
              type="button"
              onClick={() => setStageMode("slides")}
              className={cn(
                "inline-flex items-center gap-1.5 rounded px-3 py-1.5 text-xs font-medium transition-colors",
                stageMode === "slides"
                  ? "bg-white text-slate-900 shadow-xs"
                  : "text-slate-600 hover:text-slate-900",
              )}
            >
              <Presentation className="h-3.5 w-3.5" />
              Slide Deck ({activeSlides.length})
            </button>
            {!videoStudio && (
            <button
              type="button"
              onClick={() => setStageMode("images")}
              disabled={activeSlides.length === 0}
              className={cn(
                "inline-flex items-center gap-1.5 rounded px-3 py-1.5 text-xs font-medium transition-colors disabled:opacity-40",
                stageMode === "images"
                  ? "bg-white text-slate-900 shadow-xs"
                  : "text-slate-600 hover:text-slate-900",
              )}
            >
              <ImageIcon className="h-3.5 w-3.5" />
              Rendered PNGs ({Object.keys(visibleImageUrls).length})
            </button>
            )}
            {videoStudio && (
            <button
              type="button"
              onClick={() => setStageMode("video")}
              disabled={!mediaJob?.videoUrl && !previewVideoUrl}
              className={cn(
                "inline-flex items-center gap-1.5 rounded px-3 py-1.5 text-xs font-medium transition-colors disabled:opacity-40",
                stageMode === "video"
                  ? "bg-white text-slate-900 shadow-xs"
                  : "text-slate-600 hover:text-slate-900",
              )}
            >
              <Film className="h-3.5 w-3.5" />
              Lecture Video Preview
            </button>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {mediaJob ? (
              <Badge variant="outline" className="border-slate-200 text-xs font-normal text-slate-600">
                v{mediaJob.version} • {mediaJob.pptxFilename ?? "slides.pptx"}
              </Badge>
            ) : null}
            {canEditSlides && mediaJob?.deckId ? (
              <Button
                type="button"
                size="sm"
                variant="outline"
                disabled={activeSlides.length === 0 || busy}
                onClick={handleSaveSlides}
              >
                <Save className="h-3.5 w-3.5" />
                {updateDeckMutation.isPending ? "Saving..." : "Save & Re-render"}
              </Button>
            ) : null}
            {!videoStudio && (
            <Button
              type="button"
              size="sm"
              variant="outline"
              disabled={activeSlides.length === 0}
              onClick={handleDownloadPptx}
            >
              <Download className="h-3.5 w-3.5" />
              Download .pptx
            </Button>
            )}
            <Button
              type="button"
              size="sm"
              variant="outline"
              aria-pressed={showSidePanel}
              onClick={() => setShowSidePanel((prev) => !prev)}
            >
              {showSidePanel ? (
                <>
                  <PanelRightClose className="h-3.5 w-3.5" />
                  Hide AI Panel
                </>
              ) : (
                <>
                  <PanelRightOpen className="h-3.5 w-3.5" />
                  Show AI Panel
                </>
              )}
            </Button>
          </div>
        </div>}

        {!freestyle && mediaJob && (mediaJob.status === "QUEUED" || mediaJob.status === "RUNNING") ? (
          <div className="rounded-lg border border-blue-200 bg-blue-50/70 p-3">
            <div className="flex items-center justify-between text-xs font-medium text-blue-900">
              <span>
                {mediaJob.step} — {mediaJob.statusMessage || "Processing..."}
              </span>
              <span>{mediaJob.progressPercent}%</span>
            </div>
            <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-blue-100">
              <div
                className="h-full bg-blue-700 transition-all duration-300"
                style={{ width: `${mediaJob.progressPercent}%` }}
              />
            </div>
          </div>
        ) : null}

        {!freestyle && mediaJob?.status === "FAILED" && mediaJob.errorMessage ? (
          <div className="flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 p-3 text-xs text-red-800">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-600" />
            <div>
              <p className="font-semibold">Media Pipeline Failed ({mediaJob.step})</p>
              <p className="mt-0.5">{mediaJob.errorMessage}</p>
            </div>
          </div>
        ) : null}

        {freestyle || historicalTimeline ? (
          <PromptVideoPreview lesson={previewLesson} job={previewVideoUrl ? undefined : mediaJob} busy={busy}
            subtitlesUrl={selectedHistory && historicalTimeline && historySnapshot?.subtitlesPath
              ? `/api/v1/lesson-media/videos/${selectedHistory.videoId}/subtitles.vtt`
              : previewVideoUrl ? undefined : mediaJob?.subtitlesUrl}
            chapters={previewVideoUrl ? historySnapshot?.chapters : mediaJob?.chapters}
            onAction={handlePromptAction} />
        ) : activeSlides.length === 0 ? (
          <div className="flex aspect-video flex-col items-center justify-center rounded-lg border border-dashed border-slate-300 bg-slate-50 px-6 text-center">
            <Presentation className="mb-3 h-9 w-9 text-slate-400" />
            <p className="text-sm font-medium text-slate-900">
              No slides generated yet
            </p>
            <p className="mt-1 max-w-sm text-xs text-slate-500">
              {videoStudio ? "Create slides in Slide Studio or choose the prompt source to create a storyboard."
                : "Enter a topic and objectives, then generate slides."}
            </p>
          </div>
        ) : stageMode === "images" ? (
          <div className="space-y-4">
            {Object.keys(visibleImageUrls).length === 0 ? (
              <div className="flex aspect-video flex-col items-center justify-center rounded-lg border border-dashed border-slate-300 bg-slate-50 px-6 text-center">
                <ImageIcon className="mb-3 h-9 w-9 text-slate-400" />
                <p className="text-sm font-medium text-slate-900">
                  No PNG images exported yet
                </p>
                <p className="mt-1 max-w-sm text-xs text-slate-500">
                  Click &quot;Export &amp; Verify PNGs (F10)&quot; on the right to render slides via LibreOffice + PDFBox and run quality gates.
                </p>
              </div>
            ) : (
              <div className="grid gap-4 sm:grid-cols-2">
                {(mediaJob?.slideAssets ?? []).map((asset) => {
                  const src = visibleImageUrls[asset.slideId];
                  return (
                    <div
                      key={asset.slideId}
                      className="overflow-hidden rounded-lg border border-slate-200 bg-white shadow-xs"
                    >
                      {src ? (
                        <img
                          src={src}
                          alt={`Slide ${asset.order}`}
                          className="aspect-video w-full border-b border-slate-100 object-contain bg-slate-50"
                        />
                      ) : (
                        <div className="flex aspect-video items-center justify-center bg-slate-100 text-xs text-slate-500">
                          Loading image...
                        </div>
                      )}
                      <div className="flex items-center justify-between gap-2 px-3 py-2 text-xs">
                        <span className="font-medium text-slate-700">
                          Slide #{asset.order} (v{asset.version})
                        </span>
                        <span
                          className={cn(
                            "inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-medium",
                            asset.imageReady && asset.overflowCheckPassed
                              ? "bg-emerald-50 text-emerald-700"
                              : "bg-amber-50 text-amber-700",
                          )}
                        >
                          <CheckCircle2 className="h-3 w-3" />
                          {asset.imageReady && asset.overflowCheckPassed
                            ? "Image + Overflow OK"
                            : "Needs Review"}
                        </span>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        ) : stageMode === "video" ? (
          <LessonVideoPlayer lesson={previewLesson} />
        ) : canEditSlides && !shouldUseMockMediaAdapter() && mediaJob?.deckId ? (
          <SlideReviewCanvasEditor
            deckId={mediaJob.deckId}
            courseId={courseId}
            lessonId={lessonId}
            speakingSlideId={speakingKey}
            onPlayNarration={handlePlayVoice}
            onReviewSynced={(review) => {
              editorBase.current = {
                deckId: review.deckId,
                version: review.activeVersion,
              };
              setDraftSlides(
                review.slides.map((s) => ({
                  id: s.id,
                  order: s.order,
                  title: s.title,
                  subtitle: s.subtitle ?? undefined,
                  bullets: s.bullets,
                  narrationScript: s.narrationScript,
                  visualHint: s.visualHint ?? undefined,
                  layoutKey: s.layoutKey ?? null,
                  style: s.style ?? null,
                  durationSeconds: s.audioDurationSeconds
                    ? Math.ceil(s.audioDurationSeconds)
                    : undefined,
                  citations: mediaJob?.slideDeck?.find((orig) => orig.id === s.id)?.citations,
                })),
              );
            }}
          />
        ) : currentSlide ? (
          <div className="grid gap-4 md:grid-cols-[180px_minmax(0,1fr)] md:items-start">
            <aside
              aria-label="Slide thumbnails"
              className="rounded-lg border border-slate-200 bg-slate-50/70 p-2 md:sticky md:top-20"
            >
              <p className="mb-2 px-1 text-xs font-semibold text-slate-700">
                Slides ({activeSlides.length})
              </p>
              <div className="flex gap-2 overflow-x-auto pb-1 md:max-h-[calc(100vh-12rem)] md:flex-col md:overflow-x-hidden md:overflow-y-auto md:pr-1">
                {activeSlides.map((slide, idx) => {
                  const isSelected = idx === safeSlideIndex;
                  return (
                    <button
                      key={slide.id}
                      type="button"
                      aria-current={isSelected ? "true" : undefined}
                      onClick={() => setActiveSlideIndex(idx)}
                      className={cn(
                        "flex min-w-[155px] shrink-0 items-start gap-1.5 rounded-md border p-1.5 text-left transition-colors md:w-full md:min-w-0",
                        isSelected
                          ? "border-blue-600 bg-blue-50/50 ring-2 ring-blue-600/20"
                          : "border-slate-200 bg-white hover:bg-slate-50",
                      )}
                    >
                      <span
                        className={cn(
                          "w-4 shrink-0 pt-0.5 text-right text-[11px] font-semibold",
                          isSelected ? "text-blue-700" : "text-slate-400",
                        )}
                      >
                        {idx + 1}
                      </span>
                      <div className="min-w-0 flex-1 overflow-hidden rounded border border-slate-200/80 bg-white">
                        <div className="h-1 w-full bg-blue-700" />
                        <div className="aspect-video p-1.5">
                          <p className="text-[9px] text-slate-400">
                            Slide {idx + 1}
                          </p>
                          <p className="mt-0.5 line-clamp-2 text-[11px] font-semibold leading-tight text-slate-900">
                            {slide.title}
                          </p>
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>
            </aside>

            <div className="min-w-0 space-y-4">
              <div className="overflow-hidden rounded-lg border border-slate-200 bg-white shadow-xs">
                <div className="h-1.5 w-full bg-blue-700" />
                <div className="space-y-4 p-6">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-medium text-slate-500">
                      Slide {safeSlideIndex + 1} of {activeSlides.length}
                    </span>
                    {assetBySlideId.get(currentSlide.id) ? (
                      <span className="text-xs text-emerald-700">
                        Ready • v{assetBySlideId.get(currentSlide.id)?.version} •{" "}
                        {assetBySlideId.get(currentSlide.id)?.audioDurationSeconds}s
                      </span>
                    ) : null}
                  </div>

                  <Input
                    readOnly={!canEditSlides}
                    value={currentSlide.title}
                    onChange={(e) =>
                      updateSlideField(currentSlide.id, { title: e.target.value })
                    }
                    aria-label="Active slide title"
                    className="border-slate-200 text-lg font-semibold text-slate-900"
                  />

                  <div className="space-y-1.5">
                    <Label htmlFor="active-slide-bullets" className="text-xs text-slate-500">
                      Slide Bullet Points (one per line)
                    </Label>
                    <Textarea
                      id="active-slide-bullets"
                      rows={4}
                      readOnly={!canEditSlides}
                      value={currentSlide.bullets.join("\n")}
                      onChange={(e) =>
                        updateSlideField(currentSlide.id, {
                          bullets: e.target.value.split("\n"),
                        })
                      }
                      className="border-slate-200 text-sm text-slate-700"
                    />
                  </div>
                </div>
              </div>

              <div className="space-y-2 rounded-lg border border-slate-200 bg-slate-50/70 p-4">
                <div className="flex items-center justify-between gap-2">
                  <Label htmlFor="active-slide-narration" className="text-xs font-medium text-slate-700">
                    Presenter Notes & Narration Script (embedded in .pptx & TTS)
                  </Label>
                  <Button
                    type="button"
                    size="xs"
                    variant={speakingKey === currentSlide.id ? "destructive" : "outline"}
                    onClick={() =>
                      handlePlayVoice(currentSlide.id, currentSlide.narrationScript)
                    }
                  >
                    {speakingKey === currentSlide.id ? (
                      <>
                        <Square className="h-3 w-3" />
                        Stop Audio
                      </>
                    ) : (
                      <>
                        <Volume2 className="h-3.5 w-3.5" />
                        Play Slide Audio
                      </>
                    )}
                  </Button>
                </div>
                <Textarea
                  id="active-slide-narration"
                  rows={3}
                  readOnly={!canEditSlides}
                  value={currentSlide.narrationScript}
                  onChange={(e) =>
                    updateSlideField(currentSlide.id, {
                      narrationScript: e.target.value,
                    })
                  }
                  className="bg-white text-sm"
                />
              </div>
            </div>
          </div>
        ) : null}

        {(() => {
          const deckSources = (mediaJob?.slideDeck?.length ? mediaJob.slideDeck : activeSlides)
            .flatMap((s) => (s.citations ?? []).map((raw) => ({ slideOrder: s.order, citation: normalizeCitation(raw) })));
          if (stageMode !== "slides" || deckSources.length === 0) return null;
          return (
            <details className="rounded-lg border border-blue-200 bg-blue-50/50 px-3 py-2 text-xs text-slate-700">
              <summary className="cursor-pointer font-medium text-blue-900">
                Knowledge Base Sources ({deckSources.length})
              </summary>
              <ul className="mt-2 space-y-1.5 border-t border-blue-100 pt-2">
                {deckSources.map(({ slideOrder, citation: c }, cIdx) => {
                  const pageLabel =
                    c.pageStart != null
                      ? c.pageEnd && c.pageEnd !== c.pageStart
                        ? `p.${c.pageStart}-${c.pageEnd}`
                        : `p.${c.pageStart}`
                      : null;
                  return (
                    <li
                      key={`${c.documentId}-${c.chunkId ?? cIdx}`}
                      className="rounded border border-blue-100 bg-white px-2.5 py-1.5"
                    >
                      <div className="flex flex-wrap items-center gap-1.5 font-medium text-slate-900">
                        <span className="rounded bg-blue-100 px-1.5 py-0.5 text-[10px] text-blue-800">
                          Slide {slideOrder}
                        </span>
                        <span>{c.filename}</span>
                        {c.sectionPath ? (
                          <span className="text-slate-500">• {c.sectionPath}</span>
                        ) : null}
                        {pageLabel ? (
                          <span className="rounded bg-slate-100 px-1.5 py-0.5 text-[10px] text-slate-600">
                            {pageLabel}
                          </span>
                        ) : null}
                      </div>
                      {c.snippet ? (
                        <p className="mt-0.5 line-clamp-2 text-[11px] text-slate-600">
                          {c.snippet}
                        </p>
                      ) : null}
                    </li>
                  );
                })}
              </ul>
            </details>
          );
        })()}
      </div>

      {showSidePanel ? (
      <aside className="space-y-4 rounded-lg border border-slate-200 bg-white p-3.5 lg:sticky lg:top-4 lg:max-h-[calc(100vh-7rem)] lg:overflow-y-auto">
        {videoStudio && (
          <label className="block text-sm font-medium">
            Video source
            <select className="mt-1 block w-full rounded-md border p-2" value={freestyle ? "prompt" : "slides"}
              disabled={busy} onChange={(event) => {
                setSource(event.target.value === "prompt" ? "prompt" : "slides");
                setPreviewVideoUrl(undefined);
                setStageMode("slides");
              }}>
              <option value="slides">Saved slides</option>
              <option value="prompt">AI freestyle from prompt</option>
            </select>
          </label>
        )}
        {freestyle && <PromptVideoStudio job={mediaJob} busy={busy} onAction={handlePromptAction} />}
        {canEditSlides && <div className="space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-sm font-semibold text-slate-900">Generate PPTX Slides</h3>
            <button
              type="button"
              onClick={toggleAllSections}
              className="text-[11px] font-medium text-blue-700 hover:underline"
            >
              {allSectionsOpen ? "Collapse all" : "Expand all"}
            </button>
          </div>

          <StudioCollapsibleSection
            title="Topic & Objectives"
            icon={<Type className="h-3.5 w-3.5 text-slate-600" />}
            badge={topicPrompt.trim() ? "Set" : null}
            open={openSections.topic}
            onToggle={() => toggleSection("topic")}
          >
            <div className="space-y-2.5">
              <div className="space-y-1">
                <Label htmlFor="ai-topic-prompt" className="text-xs text-slate-600">
                  Topic Prompt {selectedOutlineId ? "(auto-filled from DOCX if blank)" : ""}
                </Label>
                <Input
                  id="ai-topic-prompt"
                  value={topicPrompt}
                  onChange={(e) => setTopicPrompt(e.target.value)}
                  placeholder="e.g., Spring Cloud Gateway JWT"
                  className="h-8 text-xs"
                />
              </div>

              <div className="space-y-1">
                <Label htmlFor="ai-objectives" className="text-xs text-slate-600">
                  Learning Objectives
                </Label>
                <Textarea
                  id="ai-objectives"
                  rows={2}
                  value={objectives}
                  onChange={(e) => setObjectives(e.target.value)}
                  className="text-xs"
                />
              </div>
            </div>
          </StudioCollapsibleSection>

          <StudioCollapsibleSection
            title="PPTX Template"
            icon={<LayoutTemplate className="h-3.5 w-3.5 text-blue-600" />}
            badge={
              selectedTemplateId
                ? "Custom"
                : aspectRatio === "PORTRAIT_9_16"
                  ? "Default 9:16"
                  : aspectRatio === "PORTRAIT_4_5"
                    ? "Default 4:5"
                    : "Default 16:9"
            }
            open={openSections.template}
            onToggle={() => toggleSection("template")}
          >
            <div className="mb-2.5 space-y-1">
              <Label className="text-[11px] font-medium text-slate-600">
                Slide Orientation / Aspect Ratio
              </Label>
              <div className="grid grid-cols-3 gap-1">
                {([
                  { value: "LANDSCAPE_16_9", label: "16:9 Ngang" },
                  { value: "PORTRAIT_9_16", label: "9:16 Dọc" },
                  { value: "PORTRAIT_4_5", label: "4:5 Dọc" },
                ] as const).map((opt) => (
                  <button
                    key={opt.value}
                    type="button"
                    disabled={busy}
                    onClick={() => {
                      setAspectRatio(opt.value);
                      if (selectedTemplateId) {
                        setTemplateSelection(null);
                      }
                    }}
                    className={cn(
                      "rounded border px-1.5 py-1 text-[11px] font-medium transition-colors",
                      aspectRatio === opt.value
                        ? "border-blue-600 bg-blue-50 text-blue-900"
                        : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50",
                    )}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>
            <PptxTemplateSelector
              courseId={courseId}
              selectedTemplateId={selectedTemplateId}
              aspectRatio={aspectRatio}
              disabled={busy}
              onSelectTemplate={(tpl) => {
                setTemplateSelection(tpl?.id ?? null);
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
          </StudioCollapsibleSection>

          <StudioCollapsibleSection
            title="DOCX Outline"
            icon={<FileText className="h-3.5 w-3.5 text-emerald-600" />}
            badge={selectedOutlineId ? "Attached" : null}
            open={openSections.outline}
            onToggle={() => toggleSection("outline")}
          >
            <DocxOutlineUploader
              courseId={courseId}
              lessonId={lessonId}
              selectedOutlineId={selectedOutlineId}
              outlineOverrideText={outlineOverrideText}
              outlineMode={outlineMode}
              disabled={busy}
              onSelectOutline={(outline) => {
                setOutlineSelection(outline?.id ?? null);
                if (outline?.documentTitle && !topicPrompt.trim()) {
                  setTopicPrompt(outline.documentTitle);
                }
                if (outline?.suggestedSlideCount) {
                  setSlideCount(outline.suggestedSlideCount);
                }
              }}
              onChangeOverrideText={setOutlineOverrideText}
              onChangeOutlineMode={setOutlineMode}
              onApplySuggestedSlideCount={(count) => setSlideCount(count)}
            />
          </StudioCollapsibleSection>

          <StudioCollapsibleSection
            title="Knowledge Base"
            icon={<BookOpen className="h-3.5 w-3.5 text-indigo-600" />}
            badge={knowledgeDocIds.length > 0 ? `${knowledgeDocIds.length} docs` : null}
            open={openSections.knowledge}
            onToggle={() => toggleSection("knowledge")}
          >
            <KnowledgeDocumentPicker
              variant="panel"
              courseId={courseId}
              selectedDocumentIds={knowledgeDocIds}
              onChange={setKnowledgeDocIds}
              disabled={busy}
              onProcessingChange={setHasProcessingKbDocs}
            />
          </StudioCollapsibleSection>

          <StudioCollapsibleSection
            title="Custom AI Prompt & Language"
            icon={<Sparkles className="h-3.5 w-3.5 text-amber-600" />}
            badge={customPrompt.trim() || narrationLanguage ? "Active" : null}
            open={openSections.customPrompt}
            onToggle={() => toggleSection("customPrompt")}
          >
            <div className="space-y-2.5">
              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <Label htmlFor="ai-custom-prompt" className="text-xs text-slate-600">
                    Custom AI Prompt (Learning Scope Only)
                  </Label>
                  <span className="text-[10px] text-slate-400">
                    {customPrompt.length}/1000
                  </span>
                </div>
                <Textarea
                  id="ai-custom-prompt"
                  rows={2}
                  maxLength={1000}
                  value={customPrompt}
                  onChange={(e) => setCustomPrompt(e.target.value)}
                  placeholder="Optional: e.g., Ngôn ngữ Tiếng Việt, thêm ví dụ code thực tế và bảng so sánh 2 cột (chỉ nhận yêu cầu phục vụ học tập)..."
                  className="text-xs"
                />
                <div className="flex flex-wrap gap-1">
                  {[
                    "Ngôn ngữ Tiếng Việt, ngắn gọn dễ hiểu",
                    "Đa dạng bố cục: sơ đồ pipeline, thẻ khái niệm & ví dụ code",
                    "Thêm ví dụ code minh họa thực tế",
                    "Có slide so sánh ưu/nhược điểm (2 cột)",
                  ].map((preset) => (
                    <button
                      key={preset}
                      type="button"
                      disabled={busy}
                      onClick={() =>
                        setCustomPrompt((prev) =>
                          prev.trim() ? `${prev.trim()}; ${preset}` : preset,
                        )
                      }
                      className="rounded border border-slate-200 bg-slate-50 px-1.5 py-0.5 text-[10px] text-slate-600 hover:bg-slate-100"
                    >
                      + {preset}
                    </button>
                  ))}
                </div>
              </div>

              <div className="space-y-1">
                <Label htmlFor="ai-narration-language" className="text-xs text-slate-600">
                  Narration language
                </Label>
                <select
                  id="ai-narration-language"
                  className="h-8 w-full rounded-md border border-input bg-background px-2.5 text-xs"
                  value={narrationLanguage}
                  disabled={busy}
                  onChange={(e) => setNarrationLanguage(e.target.value as NarrationLanguage | "")}
                >
                  <option value="">Match lesson language</option>
                  <option value="VI">Tiếng Việt</option>
                  <option value="EN">English</option>
                </select>
                <p className="text-[11px] text-slate-500">Applies to PowerPoint notes and the script read aloud in video.</p>
              </div>
            </div>
          </StudioCollapsibleSection>

          <div className="flex items-end gap-2 pt-1">
            <div className="w-20 space-y-1">
              <Label htmlFor="ai-slide-count" className="text-xs text-slate-600">
                Slides
              </Label>
              <Input
                id="ai-slide-count"
                type="number"
                min={2}
                max={20}
                value={slideCount}
                onChange={(e) => setSlideCount(Number(e.target.value) || 4)}
              />
            </div>

            <Button
              type="button"
              className="flex-1 bg-blue-700 text-white hover:bg-blue-800"
              disabled={busy || hasProcessingKbDocs}
              onClick={handleGenerateSlides}
            >
              <Wand2 className="h-4 w-4" />
              {generateMutation.isPending ? "Generating..." : "Generate PPTX Slides"}
            </Button>
          </div>

          {!videoStudio && mediaJob?.deckId ? (
            <Button
              type="button"
              variant="outline"
              className="w-full"
              disabled={activeSlides.length === 0 || busy}
              onClick={handleExportImages}
            >
              <ImageIcon className="h-4 w-4" />
              {exportImagesMutation.isPending
                ? "Exporting PNGs..."
                : "Export & Verify PNGs (F10)"}
            </Button>
          ) : null}
        </div>}

        {videoStudio && !freestyle && <div className="space-y-3 border-t border-slate-200 pt-4">
          <h3 className="flex items-center gap-1.5 text-sm font-semibold text-slate-900">
            <Mic className="h-4 w-4 text-slate-600" />
            Voice & Video Export
          </h3>

          <div className="space-y-1.5">
            <Label htmlFor="tts-voice-select" className="text-xs text-slate-600">
              AI Narration Voice (TTS)
            </Label>
            <div className="flex gap-2">
              <select
                id="tts-voice-select"
                value={voiceId}
                onChange={(e) => setVoiceId(e.target.value)}
                className="flex h-9 flex-1 rounded-md border border-slate-200 bg-white px-2.5 py-1 text-xs"
              >
                {TTS_VOICE_OPTIONS.map((voice) => (
                  <option key={voice.id} value={voice.id}>
                    {voice.label}
                  </option>
                ))}
              </select>
              <Button
                type="button"
                size="sm"
                variant={speakingKey === "__voice-test__" ? "destructive" : "outline"}
                onClick={() =>
                  handlePlayVoice(
                    "__voice-test__",
                    `Hello! This is a preview of the ${voiceId} narration voice.`,
                  )
                }
              >
                {speakingKey === "__voice-test__" ? "Stop" : "Test Voice"}
              </Button>
            </div>
          </div>

          <p className="text-xs text-slate-600">Animated slideshow with one narration track per slide.</p>

          <Button
            type="button"
            className="w-full bg-blue-700 text-white hover:bg-blue-800"
            disabled={!mediaJob?.deckId || activeSlides.length === 0 || busy}
            onClick={handleComposeVideo}
          >
            <Film className="h-4 w-4" />
            {composeMutation.isPending
              ? "Composing..."
              : "Compose & Sync Video"}
          </Button>
        </div>}

        {videoStudio && !freestyle && activeSlides.length > 0 ? (
          <div className="space-y-2.5 border-t border-slate-200 pt-4">
            <div className="flex items-center justify-between">
              <h3 className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                Regenerate Slides
              </h3>
              <span className="text-[11px] text-slate-500">
                {selectedSlideIds.length} selected
              </span>
            </div>

            <div className="max-h-36 space-y-1.5 overflow-y-auto">
              {activeSlides.map((slide, idx) => (
                <label
                  key={slide.id}
                  className="flex cursor-pointer items-center gap-2 rounded px-1.5 py-1 text-xs hover:bg-slate-50"
                >
                  <Checkbox
                    checked={selectedSlideIds.includes(slide.id)}
                    onCheckedChange={(checked) =>
                      toggleSlideSelection(slide.id, Boolean(checked))
                    }
                    aria-label={`Select slide ${idx + 1} for regeneration`}
                  />
                  <span className="truncate text-slate-700">
                    {idx + 1}. {slide.title}
                  </span>
                </label>
              ))}
            </div>

            <Button
              type="button"
              size="sm"
              variant="outline"
              className="w-full"
              disabled={selectedSlideIds.length === 0 || busy}
              onClick={handleRegenerateSelected}
            >
              <RefreshCw className="h-3.5 w-3.5" />
              Regenerate Selected ({selectedSlideIds.length})
            </Button>
          </div>
        ) : null}
      </aside>
      ) : null}
    </div>
  );
}
