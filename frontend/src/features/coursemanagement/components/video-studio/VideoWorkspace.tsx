import { useCourseKnowledgeLinksQuery } from "@/features/coursemanagement/hooks/useKnowledgeDocuments";
import { cn } from "@/shared/lib/utils";
import { useEffect, useRef, useState } from "react";
import { useVideoStudio, type ApplyVideoToLesson, type VideoAction } from "../../hooks/useVideoStudio";
import { isPromptVideoJob, type PromptVideoOptions } from "../../types/lesson-media.types";
import type { OnlineLesson } from "../../types/online-course.types";
import { isVideoJob, resolveStudioView } from "../../utils/video-studio-view";
import { copy } from "./video-studio.copy";
import { CreateVideoView } from "./views/CreateVideoView";
import { OutlineReviewView } from "./views/OutlineReviewView";
import { ProgressView } from "./views/ProgressView";
import { PromptForm } from "./views/PromptForm";
import { SlideSourcePanel } from "./views/SlideSourcePanel";
import type { VideoSource } from "./views/SourcePicker";
import { VideoReadyView } from "./views/VideoReadyView";

export function VideoWorkspace({ courseId, courseTitle, lesson, published, requestedDeckId, onApplyToLesson }: {
  courseId: string;
  courseTitle?: string;
  lesson: OnlineLesson;
  published?: boolean;
  requestedDeckId?: string;
  onApplyToLesson: ApplyVideoToLesson;
}) {
  const studio = useVideoStudio(courseId, lesson, onApplyToLesson, courseTitle);
  const { job, deck, media, slides, savedDeck, plan, versions, activeJob, busy } = studio;
  const [creating, setCreating] = useState(false);
  const [editingReview, setEditingReview] = useState<string>();
  const [dismissedJob, setDismissedJob] = useState<string>();
  const [selectedSource, setSource] = useState<VideoSource>();
  const [draft, setDraft] = useState<string>();
  const [options, setOptions] = useState<PromptVideoOptions>({});
  const [voice, setVoice] = useState<string>();
  const { data: courseKnowledgeLinks = [] } = useCourseKnowledgeLinksQuery(courseId);
  const [knowledgeDocIds, setKnowledgeDocIds] = useState<string[]>([]);
  const prefilledKbRef = useRef(false);
  useEffect(() => {
    if (!prefilledKbRef.current && knowledgeDocIds.length === 0 && courseKnowledgeLinks.length > 0) {
      prefilledKbRef.current = true;
      setKnowledgeDocIds(Array.from(new Set(courseKnowledgeLinks.map((l) => l.document_id))));
    }
  }, [courseKnowledgeLinks, knowledgeDocIds.length]);
  const region = useRef<HTMLElement>(null);

  const currentJob = dismissedJob && job?.id === dismissedJob && job.status === "FAILED" ? activeJob : job;
  const hasVideo = Boolean(activeJob || lesson.videoUrl || versions.data?.some(version => version.active));
  const clarify = currentJob?.status === "FAILED" && (plan.data?.brief?.decision === "CLARIFY" || currentJob.errorCode === "CLARIFY");
  const clarification = clarify ? plan.data?.brief?.clarifyQuestion || currentJob?.errorMessage || copy.clarify : undefined;
  const source = selectedSource ?? (clarify || editingReview ? "prompt" : slides.length ? "slides" : "prompt");
  const prompt = draft ?? (isPromptVideoJob(currentJob) ? currentJob?.topicPrompt ?? "" : "");
  const voiceId = voice ?? studio.defaultVoiceId;
  const view = resolveStudioView(currentJob, { create: creating, editingReview: Boolean(editingReview && editingReview === job?.id),
    hasVideo, starting: studio.generating, failed: !clarify && Boolean(studio.failure), clarify });
  const waitingForSlides = isPromptVideoJob(job) && savedDeck.isLoading;
  const settlingInitialView = media.isLoading || (view === "CREATE" && !creating && !clarify && (waitingForSlides || versions.isLoading));
  const invalidDeck = requestedDeckId && requestedDeckId !== job?.deckId && requestedDeckId !== deck?.deckId;
  const loadedView = settlingInitialView || (invalidDeck && waitingForSlides) || media.isError || invalidDeck ? null : view;

  useEffect(() => {
    if (loadedView) region.current?.querySelector<HTMLElement>("[data-view-heading]")?.focus();
  }, [loadedView]);

  const slideLink = { pathname: "/ai-slide-studio", search: new URLSearchParams({ courseId, lessonId: lesson.id }).toString() };
  const learnerLink = published ? `/courses/${courseId}/learn/${lesson.id}` : undefined;
  const run = async (action: VideoAction) => {
    setDismissedJob(undefined);
    if (await studio.run(action)) {
      setCreating(false);
      setEditingReview(undefined);
    }
  };
  const backToVideo = () => {
    studio.clearFailure();
    setEditingReview(undefined);
    setCreating(false);
    setDismissedJob(job?.status === "FAILED" ? job.id : undefined);
  };
  const editDescription = () => {
    studio.clearFailure();
    setDraft(prompt);
    setSource("prompt");
    setCreating(true);
    setEditingReview(job?.id);
  };
  const tryAgain = () => {
    const attempt = studio.attempt;
    // Approval consumes the review job. A failed render needs a fresh prompt submission.
    if (attempt && !(attempt.type === "prompt" && attempt.action.type === "proceed")) {
      void run(attempt);
      return;
    }
    setDraft(prompt);
    setSource(isPromptVideoJob(job) ? "prompt" : "slides");
    setCreating(true);
    setDismissedJob(job?.id);
    studio.clearFailure();
  };

  const status = view === "PROGRESS" ? copy.generating : view === "REVIEW" ? copy.reviewStatus
    : view === "FAILED" ? copy.failed : hasVideo ? copy.hasVideo : copy.noVideo;
  const pendingJob = isVideoJob(job) && (job?.status === "RUNNING" || job?.status === "QUEUED") ? job : undefined;

  return (
    <section ref={region} aria-label={copy.workspace} className="mx-auto w-full min-w-0 max-w-[960px] space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 pb-4">
        <h2 className="min-w-0 break-words text-xl font-semibold text-slate-900">{lesson.title}</h2>
        <span aria-live="polite" aria-atomic="true" className={cn("rounded-full px-3 py-1 text-xs font-medium",
          view === "FAILED" ? "bg-red-50 text-red-800" : view === "PROGRESS" || view === "REVIEW" ? "bg-amber-50 text-amber-800"
            : hasVideo ? "bg-emerald-50 text-emerald-800" : "bg-slate-100 text-slate-600")}>{loadedView && status}</span>
      </div>
      {settlingInitialView || (invalidDeck && waitingForSlides) ? <p role="status">{copy.loading}</p>
        : media.isError ? <p role="alert">{copy.loadFailed}</p>
          : invalidDeck ? <p role="alert">{copy.invalidDeck}</p>
            : view === "CREATE" ? (
              <CreateVideoView source={source} setSource={setSource} clarification={clarification}
                back={editingReview ? { label: copy.backToOutline, onClick: () => { setEditingReview(undefined); setCreating(false); studio.clearFailure(); } }
                  : hasVideo ? { label: copy.back, onClick: backToVideo } : undefined}>
                {source === "prompt" ? <PromptForm prompt={prompt} options={options} busy={busy}
                  courseId={courseId} lessonTitle={lesson.title}
                  selectedDocumentIds={knowledgeDocIds} onSelectedDocumentIdsChange={setKnowledgeDocIds}
                  onPromptChange={setDraft} onOptionsChange={setOptions} onSubmit={() => {
                    const selected = { ...options, audience: options.audience?.trim() || undefined };
                    void run({ type: "prompt", action: { type: "generate", prompt: prompt.trim(),
                      lessonTitle: lesson.title,
                      lessonSummary: lesson.summary,
                      options: Object.values(selected).some(Boolean) ? selected : undefined,
                      ...(knowledgeDocIds.length > 0 ? { useKnowledgeBase: true, knowledgeDocumentIds: knowledgeDocIds } : {}) } });
                  }} />
                  : <SlideSourcePanel slides={slides} assets={deck?.slideAssets} slideLink={slideLink}
                    voiceId={voiceId} onVoiceChange={setVoice} busy={busy} loading={waitingForSlides}
                    loadError={isPromptVideoJob(job) && savedDeck.isError}
                    onSubmit={() => void run({ type: "slides", voiceId })} />}
              </CreateVideoView>
            ) : view === "REVIEW" ? (
              <OutlineReviewView key={job?.planId} plan={plan.data} error={plan.isError || !job?.planId} busy={busy}
                onReload={() => { if (job?.planId) void plan.refetch(); }} onEdit={editDescription}
                onFeedback={feedback => job?.planId
                  ? studio.run({ type: "prompt", action: { type: "feedback", planId: job.planId, feedback } })
                  : Promise.resolve(false)}
                onProceed={() => { if (job?.planId) void run({ type: "prompt", action: { type: "proceed", planId: job.planId } }); }} />
            ) : view === "READY" ? (
              <VideoReadyView studio={studio} lesson={lesson} learnerLink={learnerLink} onNew={() => {
                setDraft(""); setOptions({}); setVoice(undefined); setSource(undefined); setCreating(true);
              }} />
            ) : (
              <ProgressView job={pendingJob} prompt={pendingJob ? isPromptVideoJob(pendingJob) : studio.attempt?.type === "prompt"}
                failure={view === "FAILED" ? { code: currentJob?.status === "FAILED" ? currentJob.errorCode : undefined,
                  detail: studio.failure || currentJob?.errorMessage } : undefined}
                onRetry={tryAgain} onBack={hasVideo ? backToVideo : undefined} />
            )}
    </section>
  );
}
