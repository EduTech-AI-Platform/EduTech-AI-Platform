import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useCallback, useEffect, useState } from "react";
import { toast } from "sonner";
import { buildTranscriptFromSlides, lessonMediaApi, shouldUseMockMediaAdapter, TTS_VOICE_OPTIONS } from "../api/lesson-media.api";
import { copy } from "../components/video-studio/video-studio.copy";
import { useSlideGenerationQueue } from "../context/SlideGenerationQueueContext";
import { isPromptVideoJob, type LessonMediaJob } from "../types/lesson-media.types";
import type { OnlineLesson, OnlineSlideItem, OnlineTranscriptCue } from "../types/online-course.types";
import { isVideoJob } from "../utils/video-studio-view";
import {
  onlineCourseKeys, promptPlanQueryKey, type PromptVideoAction, useComposeLessonVideoMutation, useLessonMediaJobQuery,
  useMediaVersionsQuery, usePromptVideoMutation, useRegenerateSlidesMutation, useRollbackMediaMutation,
} from "./useOnlineCourses";

export type ApplyVideoToLesson = (payload: {
  slides: OnlineSlideItem[];
  transcript: OnlineTranscriptCue[];
  estimatedMinutes: number;
  voiceId: string;
  mediaVersion: number;
  videoUrl?: string;
}) => void | Promise<void>;

export type VideoAction =
  | { type: "prompt"; action: PromptVideoAction }
  | { type: "slides"; voiceId: string }
  | { type: "regenerateSlides"; voiceId: string; slideIds: string[] };

export function useVideoStudio(
  courseId: string,
  lesson: OnlineLesson,
  onApplyToLesson: ApplyVideoToLesson,
  courseTitle?: string,
) {
  const lessonId = lesson.id;
  const client = useQueryClient();
  const { trackJobs } = useSlideGenerationQueue();
  const jobKey = onlineCourseKeys.mediaJob(courseId, lessonId);
  const media = useLessonMediaJobQuery(courseId, lessonId);
  const job = media.data;
  const promptJob = isPromptVideoJob(job);
  const savedDeck = useQuery({
    queryKey: [...jobKey, "saved-slides", job?.id],
    queryFn: () => lessonMediaApi.getSavedSlideDeck(courseId, lessonId),
    enabled: promptJob,
  });
  const deck = promptJob ? savedDeck.data : job;
  const slides = deck?.slideDeck ?? lesson.slides ?? [];
  const planId = promptJob && (job?.status === "AWAITING_REVIEW" || job?.status === "FAILED") ? job.planId : undefined;
  const plan = useQuery({
    queryKey: promptPlanQueryKey(planId ?? ""),
    queryFn: () => lessonMediaApi.getPromptPlan(planId!),
    enabled: Boolean(planId),
  });

  const trackVideoJob = useCallback((mediaJob: LessonMediaJob) => {
    trackJobs([{
      jobId: mediaJob.id,
      kind: "VIDEO",
      courseId,
      lessonId,
      lessonTitle: lesson.title || mediaJob.topicPrompt || `Lesson #${lessonId}`,
      courseTitle,
      step: mediaJob.step,
      stage: mediaJob.stage,
      status: mediaJob.status,
      progressPercent: mediaJob.progressPercent,
      statusMessage: mediaJob.statusMessage,
      errorMessage: mediaJob.errorMessage,
      videoDurationSeconds: mediaJob.videoDurationSeconds,
      updatedAt: mediaJob.updatedAt,
    }]);
  }, [courseId, courseTitle, lesson.title, lessonId, trackJobs]);

  const prompt = usePromptVideoMutation(courseId, lessonId, {
    onEnqueued: (queuedJob) => trackVideoJob(queuedJob),
  });
  const compose = useComposeLessonVideoMutation();
  const regenerate = useRegenerateSlidesMutation();
  const rollback = useRollbackMediaMutation();
  const versions = useMediaVersionsQuery(job?.deckId ?? deck?.deckId);

  const [attempt, setAttempt] = useState<VideoAction>();
  const [failure, setFailure] = useState<string>();
  const [previousVideo, setPreviousVideo] = useState<LessonMediaJob>();
  const [syncing, setSyncing] = useState(false);
  const [syncError, setSyncError] = useState(false);
  const activeJob = isVideoJob(job) && job?.status === "SUCCEEDED" ? job : previousVideo;
  const generating = prompt.isPending && prompt.variables?.type !== "feedback" || compose.isPending || regenerate.isPending;
  const busy = prompt.isPending || compose.isPending || regenerate.isPending || rollback.isPending;
  const storedVoice = deck?.voiceId || lesson.voiceId;
  const defaultVoiceId = TTS_VOICE_OPTIONS.find(voice => voice.id === storedVoice)?.id ?? TTS_VOICE_OPTIONS[0].id;

  useEffect(() => {
    if (job?.syncStatus === "SYNCED") void client.invalidateQueries({ queryKey: onlineCourseKeys.all });
  }, [job?.id, job?.syncStatus, client]);

  const acceptJob = async (result: LessonMediaJob, voiceId = result.voiceId, fallbackDuration = 60, restoring = false) => {
    if (result.status !== "SUCCEEDED") return;
    setPreviousVideo(result);
    if (shouldUseMockMediaAdapter() || result.syncStatus === "SYNCED") {
      await onApplyToLesson({
        slides: result.slideDeck,
        transcript: result.transcript ?? (restoring ? [] : buildTranscriptFromSlides(result.slideDeck)),
        estimatedMinutes: Math.max(1, Math.ceil((result.videoDurationSeconds ?? fallbackDuration) / 60)),
        voiceId,
        mediaVersion: result.version,
        videoUrl: result.videoUrl,
      });
    }
  };

  const run = async (action: VideoAction) => {
    if (busy) return false;
    const feedback = action.type === "prompt" && action.action.type === "feedback";
    const proceeding = action.type === "prompt" && action.action.type === "proceed";
    if (!feedback) setAttempt(action);
    setFailure(undefined);
    if (activeJob) setPreviousVideo(activeJob);
    try {
      if (action.type === "prompt") {
        const result = await prompt.mutateAsync(action.action);
        if (!feedback) trackVideoJob(result);
        await acceptJob(result);
      } else {
        const params = { courseId, lessonId, deckId: deck?.deckId, version: deck?.deckVersion ?? deck?.version, slides, voiceId: action.voiceId, onEnqueued: trackVideoJob };
        if (action.type === "slides") {
          const invalidNotes = slides.findIndex(slide => !slide.narrationScript.trim()
            || new TextEncoder().encode(slide.narrationScript).length > 5000);
          if (invalidNotes >= 0) throw new Error(`Slide ${invalidNotes + 1}: speaker notes are required and must not exceed 5000 UTF-8 bytes.`);
          const result = await compose.mutateAsync({ ...params, topicPrompt: deck?.topicPrompt || lesson.title, objectives: deck?.objectives });
          trackVideoJob(result);
          await acceptJob(result, action.voiceId, 120);
        } else {
          if (!action.slideIds.length) return false;
          const result = await regenerate.mutateAsync({ ...params, slideIds: action.slideIds });
          trackVideoJob(result);
          await acceptJob(result, action.voiceId, 120);
        }
      }
      return true;
    } catch (error) {
      if (feedback) toast.error(copy.outlineFailed);
      else if (proceeding && client.getQueryData<LessonMediaJob | null>(jobKey)?.status === "AWAITING_REVIEW") {
        toast.error(copy.proceedFailed);
      }
      else setFailure(error instanceof Error && error.message ? error.message : copy.generationFailed);
      return false;
    }
  };

  const restore = async (version: number) => {
    const deckId = job?.deckId ?? deck?.deckId;
    if (busy || !deckId) return false;
    try {
      const restored = await rollback.mutateAsync({ courseId, lessonId, deckId, version });
      await acceptJob(restored, restored.voiceId, 1, true);
      return true;
    } catch {
      toast.error(copy.restoreFailed);
      return false;
    }
  };

  const retrySync = async () => {
    if (syncing || !activeJob) return;
    setSyncing(true);
    setSyncError(false);
    try {
      const result = await lessonMediaApi.retrySync(activeJob.id);
      setPreviousVideo(result);
      client.setQueryData<LessonMediaJob | null>(jobKey, current => current?.id === result.id ? result : current);
      await client.invalidateQueries({ queryKey: onlineCourseKeys.all });
    } catch {
      setSyncError(true);
    } finally {
      setSyncing(false);
    }
  };

  return {
    media, job, deck, slides, savedDeck, plan, activeJob, versions, generating, busy, attempt, failure,
    defaultVoiceId, run, restore, retrySync, syncing, syncError,
    clearFailure: () => setFailure(undefined),
  };
}
