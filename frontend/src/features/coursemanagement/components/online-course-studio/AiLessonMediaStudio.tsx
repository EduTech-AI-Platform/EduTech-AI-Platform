import {
  buildTranscriptFromSlides,
  TTS_VOICE_OPTIONS,
} from "@/features/coursemanagement/api/lesson-media.api";
import { LessonVideoPlayer } from "@/features/coursemanagement/components/online-course/LessonVideoPlayer";
import {
  useComposeLessonVideoMutation,
  useGenerateAiSlidesMutation,
  useLessonMediaJobQuery,
  useRegenerateSlidesMutation,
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
  Download,
  Film,
  Mic,
  Presentation,
  RefreshCw,
  Square,
  Volume2,
  Wand2,
} from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { toast } from "sonner";

interface AiLessonMediaStudioProps {
  courseId: string;
  lessonId: string;
  initialTopic: string;
  initialSlides: OnlineSlideItem[];
  initialVoiceId?: string;
  onApplyToLesson: (payload: {
    slides: OnlineSlideItem[];
    transcript: OnlineTranscriptCue[];
    estimatedMinutes: number;
    voiceId: string;
    mediaVersion: number;
  }) => void;
}

export function AiLessonMediaStudio({
  courseId,
  lessonId,
  initialTopic,
  initialSlides,
  initialVoiceId,
  onApplyToLesson,
}: AiLessonMediaStudioProps) {
  const { data: mediaJob } = useLessonMediaJobQuery(courseId, lessonId);
  const generateMutation = useGenerateAiSlidesMutation();
  const composeMutation = useComposeLessonVideoMutation();
  const regenerateMutation = useRegenerateSlidesMutation();

  const [topicPrompt, setTopicPrompt] = useState(
    mediaJob?.topicPrompt || initialTopic || "Microservice Architecture",
  );
  const [objectives, setObjectives] = useState(
    mediaJob?.objectives ||
      "Explain core design principles; highlight reliability checks; summarize practical takeaways",
  );
  const [slideCount, setSlideCount] = useState(4);
  const [voiceId, setVoiceId] = useState(
    mediaJob?.voiceId || initialVoiceId || TTS_VOICE_OPTIONS[0].id,
  );
  const [draftSlides, setDraftSlides] = useState<OnlineSlideItem[]>(
    () => mediaJob?.slideDeck ?? initialSlides,
  );
  const [activeSlideIndex, setActiveSlideIndex] = useState(0);
  const [selectedSlideIds, setSelectedSlideIds] = useState<string[]>([]);
  const [speakingKey, setSpeakingKey] = useState<string | null>(null);
  const [stageMode, setStageMode] = useState<"slides" | "video">("slides");

  const cancelSpeechRef = useRef<(() => void) | null>(null);

  useEffect(() => {
    return () => {
      cancelSpeechRef.current?.();
      stopNarration();
    };
  }, []);

  const activeSlides = useMemo(
    () => (draftSlides.length > 0 ? draftSlides : mediaJob?.slideDeck ?? initialSlides),
    [draftSlides, initialSlides, mediaJob?.slideDeck],
  );

  const safeSlideIndex = Math.min(
    activeSlideIndex,
    Math.max(0, activeSlides.length - 1),
  );
  const currentSlide = activeSlides[safeSlideIndex];

  const previewLesson: OnlineLesson = useMemo(() => {
    const totalSeconds = activeSlides.reduce(
      (sum, item) => sum + (item.durationSeconds ?? 30),
      0,
    );
    return {
      id: lessonId,
      moduleId: "preview",
      order: 1,
      title: topicPrompt || initialTopic || "Lecture Video",
      type: "VIDEO",
      durationMinutes: Math.max(1, Math.ceil(totalSeconds / 60)),
      summary: objectives || "Narrated lecture slides.",
      voiceId,
      mediaVersion: mediaJob?.version ?? 1,
      slides: activeSlides,
      transcript: buildTranscriptFromSlides(activeSlides),
    };
  }, [
    activeSlides,
    initialTopic,
    lessonId,
    mediaJob?.version,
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
    stopAnyVoicePreview();
    try {
      const job = await generateMutation.mutateAsync({
        courseId,
        lessonId,
        topicPrompt,
        objectives,
        slideCount,
        voiceId,
      });
      setDraftSlides(job.slideDeck);
      setActiveSlideIndex(0);
      setSelectedSlideIds([]);
      setStageMode("slides");
      toast.success(`Generated ${job.slideDeck.length} slides (${job.pptxFilename})`);
    } catch {
      toast.error("Failed to generate slides.");
    }
  };

  const handleDownloadPptx = () => {
    if (activeSlides.length === 0) {
      toast.error("Generate or add slides before exporting PPTX.");
      return;
    }
    const { filename } = downloadPptxFile(topicPrompt || initialTopic, activeSlides);
    toast.success(`Downloaded ${filename}`);
  };

  const handleComposeVideo = async () => {
    if (activeSlides.length === 0) {
      toast.error("Generate slides first.");
      return;
    }
    stopAnyVoicePreview();
    try {
      const job = await composeMutation.mutateAsync({
        courseId,
        lessonId,
        slides: activeSlides,
        voiceId,
        topicPrompt,
        objectives,
      });
      setDraftSlides(job.slideDeck);
      setStageMode("video");
      onApplyToLesson({
        slides: job.slideDeck,
        transcript: buildTranscriptFromSlides(job.slideDeck),
        estimatedMinutes: Math.max(
          1,
          Math.ceil((job.videoDurationSeconds ?? 120) / 60),
        ),
        voiceId,
        mediaVersion: job.version,
      });
      toast.success(`Composed video (v${job.version}) & synced to lesson`);
    } catch {
      toast.error("Video composition failed.");
    }
  };

  const handleRegenerateSelected = async () => {
    if (selectedSlideIds.length === 0) {
      toast.error("Select at least one slide to regenerate.");
      return;
    }
    stopAnyVoicePreview();
    try {
      const job = await regenerateMutation.mutateAsync({
        courseId,
        lessonId,
        slideIds: selectedSlideIds,
        voiceId,
        slides: activeSlides,
      });
      setDraftSlides(job.slideDeck);
      onApplyToLesson({
        slides: job.slideDeck,
        transcript: buildTranscriptFromSlides(job.slideDeck),
        estimatedMinutes: Math.max(
          1,
          Math.ceil((job.videoDurationSeconds ?? 120) / 60),
        ),
        voiceId,
        mediaVersion: job.version,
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

  return (
    <div className="grid gap-6 lg:grid-cols-[1fr_320px] lg:items-start">
      <div className="min-w-0 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 pb-3">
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
            <button
              type="button"
              onClick={() => setStageMode("video")}
              disabled={activeSlides.length === 0}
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
          </div>

          <div className="flex items-center gap-2">
            {mediaJob ? (
              <Badge variant="outline" className="border-slate-200 text-xs font-normal text-slate-600">
                v{mediaJob.version} • {mediaJob.pptxFilename ?? "slides.pptx"}
              </Badge>
            ) : null}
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
          </div>
        </div>

        {activeSlides.length === 0 ? (
          <div className="flex aspect-video flex-col items-center justify-center rounded-lg border border-dashed border-slate-300 bg-slate-50 px-6 text-center">
            <Presentation className="mb-3 h-9 w-9 text-slate-400" />
            <p className="text-sm font-medium text-slate-900">
              No slides generated yet
            </p>
            <p className="mt-1 max-w-sm text-xs text-slate-500">
              Enter a topic and objectives in the panel on the right, then click Generate PPTX Slides.
            </p>
          </div>
        ) : stageMode === "video" ? (
          <LessonVideoPlayer lesson={previewLesson} />
        ) : currentSlide ? (
          <div className="space-y-4">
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
                value={currentSlide.narrationScript}
                onChange={(e) =>
                  updateSlideField(currentSlide.id, {
                    narrationScript: e.target.value,
                  })
                }
                className="bg-white text-sm"
              />
            </div>

            <div className="flex gap-2 overflow-x-auto pb-1">
              {activeSlides.map((slide, idx) => (
                <button
                  key={slide.id}
                  type="button"
                  onClick={() => setActiveSlideIndex(idx)}
                  className={cn(
                    "min-w-[150px] max-w-[180px] shrink-0 rounded-md border p-2.5 text-left transition-colors",
                    idx === safeSlideIndex
                      ? "border-blue-700 bg-blue-50/50"
                      : "border-slate-200 bg-white hover:bg-slate-50",
                  )}
                >
                  <p className="text-[11px] font-medium text-slate-500">
                    Slide {idx + 1}
                  </p>
                  <p className="mt-0.5 truncate text-xs font-semibold text-slate-900">
                    {slide.title}
                  </p>
                </button>
              ))}
            </div>
          </div>
        ) : null}
      </div>

      <aside className="space-y-5 rounded-lg border border-slate-200 bg-white p-4">
        <div className="space-y-3">
          <h3 className="text-sm font-semibold text-slate-900">
            1. Generate PPTX Slides
          </h3>

          <div className="space-y-1.5">
            <Label htmlFor="ai-topic-prompt" className="text-xs text-slate-600">
              Topic Prompt
            </Label>
            <Input
              id="ai-topic-prompt"
              value={topicPrompt}
              onChange={(e) => setTopicPrompt(e.target.value)}
              placeholder="e.g., Spring Cloud Gateway JWT"
            />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="ai-objectives" className="text-xs text-slate-600">
              Learning Objectives
            </Label>
            <Textarea
              id="ai-objectives"
              rows={2}
              value={objectives}
              onChange={(e) => setObjectives(e.target.value)}
            />
          </div>

          <div className="flex items-end gap-2">
            <div className="w-20 space-y-1">
              <Label htmlFor="ai-slide-count" className="text-xs text-slate-600">
                Slides
              </Label>
              <Input
                id="ai-slide-count"
                type="number"
                min={2}
                max={8}
                value={slideCount}
                onChange={(e) => setSlideCount(Number(e.target.value) || 4)}
              />
            </div>

            <Button
              type="button"
              className="flex-1 bg-blue-700 text-white hover:bg-blue-800"
              disabled={generateMutation.isPending}
              onClick={handleGenerateSlides}
            >
              <Wand2 className="h-4 w-4" />
              {generateMutation.isPending ? "Generating..." : "Generate PPTX Slides"}
            </Button>
          </div>
        </div>

        <div className="space-y-3 border-t border-slate-200 pt-4">
          <h3 className="flex items-center gap-1.5 text-sm font-semibold text-slate-900">
            <Mic className="h-4 w-4 text-slate-600" />
            2. Voice & Video Export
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

          <Button
            type="button"
            className="w-full bg-blue-700 text-white hover:bg-blue-800"
            disabled={activeSlides.length === 0 || composeMutation.isPending}
            onClick={handleComposeVideo}
          >
            <Film className="h-4 w-4" />
            {composeMutation.isPending
              ? "Composing..."
              : "Compose & Sync Video"}
          </Button>
        </div>

        {activeSlides.length > 0 ? (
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
              disabled={selectedSlideIds.length === 0 || regenerateMutation.isPending}
              onClick={handleRegenerateSelected}
            >
              <RefreshCw className="h-3.5 w-3.5" />
              Regenerate Selected ({selectedSlideIds.length})
            </Button>
          </div>
        ) : null}
      </aside>
    </div>
  );
}
