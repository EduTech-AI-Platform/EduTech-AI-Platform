import {
  lessonMediaApi,
  shouldUseMockMediaAdapter,
} from "@/features/coursemanagement/api/lesson-media.api";
import { onlineCourseKeys } from "@/features/coursemanagement/hooks/useOnlineCourses";
import type { LessonMediaJob } from "@/features/coursemanagement/types/lesson-media.types";
import { isDevAuthBypassEnabled } from "@/shared/auth/dev-auth";
import type { RootState } from "@/shared/auth/store/store";
import { usePermissions } from "@/shared/hooks/usePermissions";
import { addNotification } from "@/shared/notification/store/notificationSlice";
import { getHomePathByRole } from "@/shared/utils/rbac.utils";
import { useQueryClient } from "@tanstack/react-query";
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { useDispatch, useSelector } from "react-redux";
import { useNavigate } from "react-router-dom";
import { toast } from "sonner";

export type MediaQueueJobKind = "SLIDE" | "VIDEO";

export interface TrackedSlideJob {
  jobId: string;
  kind: MediaQueueJobKind;
  courseId: string;
  lessonId: string;
  lessonTitle: string;
  courseTitle?: string;
  step?: LessonMediaJob["step"];
  stage?: LessonMediaJob["stage"];
  status: LessonMediaJob["status"];
  progressPercent: number;
  statusMessage?: string;
  errorMessage?: string;
  slideCount?: number;
  videoDurationSeconds?: number;
  updatedAt: string;
}

export interface TrackSlideJobInput {
  jobId: string;
  kind?: MediaQueueJobKind;
  courseId: string;
  lessonId: string;
  lessonTitle: string;
  courseTitle?: string;
  step?: LessonMediaJob["step"];
  stage?: LessonMediaJob["stage"];
  status?: LessonMediaJob["status"];
  progressPercent?: number;
  statusMessage?: string;
  errorMessage?: string;
  slideCount?: number;
  videoDurationSeconds?: number;
  updatedAt?: string;
}

interface SlideGenerationQueueContextValue {
  jobs: TrackedSlideJob[];
  isExpanded: boolean;
  setIsExpanded: (expanded: boolean) => void;
  toggleExpanded: () => void;
  trackJobs: (inputs: TrackSlideJobInput[]) => void;
  dismissJob: (jobId: string) => void;
  clearFinished: () => void;
}

const DEFAULT_CONTEXT: SlideGenerationQueueContextValue = {
  jobs: [],
  isExpanded: false,
  setIsExpanded: () => {},
  toggleExpanded: () => {},
  trackJobs: () => {},
  dismissJob: () => {},
  clearFinished: () => {},
};

const SlideGenerationQueueContext =
  createContext<SlideGenerationQueueContextValue>(DEFAULT_CONTEXT);

const STORAGE_PREFIX = "edutech.slideQueueTracker.v1::";
const TWO_HOURS_MS = 2 * 60 * 60 * 1000;
const POLL_INTERVAL_MS = 3000;

function resolveJobKind(step?: LessonMediaJob["step"]): MediaQueueJobKind {
  if (
    step === "VIDEO_COMPOSE" ||
    step === "REGENERATE_SLIDES" ||
    step === "PROMPT_PLAN" ||
    step === "PROMPT_VIDEO"
  ) {
    return "VIDEO";
  }
  return "SLIDE";
}

function queueKey(
  kind: MediaQueueJobKind,
  courseId: string,
  lessonId: string,
): string {
  return `${kind}::${courseId}::${lessonId}`;
}

function formatDuration(seconds: number): string {
  const total = Math.max(0, Math.round(seconds));
  const mins = Math.floor(total / 60);
  const secs = total % 60;
  return mins > 0 ? `${mins}m ${secs}s` : `${secs}s`;
}

function isJobActive(status: LessonMediaJob["status"]): boolean {
  return status === "QUEUED" || status === "RUNNING";
}

function readStoredJobs(storageKey: string): TrackedSlideJob[] {
  if (typeof window === "undefined" || !window.localStorage) return [];
  try {
    const raw = window.localStorage.getItem(storageKey);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as Array<
      Omit<TrackedSlideJob, "kind"> & { kind?: MediaQueueJobKind }
    >;
    if (!Array.isArray(parsed)) return [];
    const cutoff = Date.now() - TWO_HOURS_MS;
    return parsed
      .filter((item) => {
        if (!item || !item.jobId || !item.courseId || !item.lessonId) return false;
        if (isJobActive(item.status)) return true;
        const ts = Date.parse(item.updatedAt);
        return Number.isFinite(ts) && ts >= cutoff;
      })
      .map((item) => ({
        ...item,
        kind: item.kind ?? resolveJobKind(item.step),
      }));
  } catch {
    return [];
  }
}

function writeStoredJobs(storageKey: string, jobs: TrackedSlideJob[]): void {
  if (typeof window === "undefined" || !window.localStorage) return;
  try {
    window.localStorage.setItem(storageKey, JSON.stringify(jobs));
  } catch {
    // ignore storage quota errors
  }
}

function buildStudioUrl(
  kind: MediaQueueJobKind,
  courseId: string,
  lessonId: string,
): string {
  const path = kind === "VIDEO" ? "/ai-video-studio" : "/ai-slide-studio";
  return `${path}?courseId=${encodeURIComponent(courseId)}&lessonId=${encodeURIComponent(lessonId)}`;
}

export function SlideGenerationQueueProvider({
  children,
}: {
  children: React.ReactNode;
}) {
  const hasStoredAuth = useSelector(
    (state: RootState) => state.auth.isAuthenticated,
  );
  const isAuthenticated = hasStoredAuth || isDevAuthBypassEnabled;
  const { activeRole, hasPermission, user } = usePermissions();
  const isStudentView =
    getHomePathByRole(activeRole, hasPermission) === "/student";
  const enabled = isAuthenticated && !isStudentView;

  const storageKey = `${STORAGE_PREFIX}${user?.email || "staff"}`;
  const [jobs, setJobs] = useState<TrackedSlideJob[]>(() =>
    enabled ? readStoredJobs(storageKey) : [],
  );
  const [isExpanded, setIsExpanded] = useState(false);

  const queryClient = useQueryClient();
  const dispatch = useDispatch();
  const navigate = useNavigate();

  const seenActiveIdsRef = useRef<Set<string>>(new Set());
  const notifiedIdsRef = useRef<Set<string>>(new Set());
  const jobsRef = useRef<TrackedSlideJob[]>(jobs);
  useEffect(() => {
    jobsRef.current = jobs;
  }, [jobs]);

  useEffect(() => {
    if (!enabled) {
      setJobs([]);
      return;
    }
    const stored = readStoredJobs(storageKey);
    for (const item of stored) {
      if (isJobActive(item.status)) {
        seenActiveIdsRef.current.add(item.jobId);
      } else {
        notifiedIdsRef.current.add(item.jobId);
      }
    }
    setJobs(stored);
  }, [enabled, storageKey]);

  useEffect(() => {
    if (!enabled) return;
    writeStoredJobs(storageKey, jobs);
  }, [enabled, jobs, storageKey]);

  const notifyCompletion = useCallback(
    (job: TrackedSlideJob) => {
      if (notifiedIdsRef.current.has(job.jobId)) return;
      notifiedIdsRef.current.add(job.jobId);

      const isVideo = job.kind === "VIDEO";
      const studioUrl = buildStudioUrl(job.kind, job.courseId, job.lessonId);
      const succeeded = job.status === "SUCCEEDED";
      const awaitingReview = job.status === "AWAITING_REVIEW";

      void queryClient.invalidateQueries({
        queryKey: onlineCourseKeys.mediaJob(job.courseId, job.lessonId),
      });
      void queryClient.invalidateQueries({
        queryKey: onlineCourseKeys.courseMediaJobsPrefix(job.courseId),
      });
      if (isVideo) {
        void queryClient.invalidateQueries({
          queryKey: onlineCourseKeys.all,
        });
      }

      if (isVideo) {
        if (succeeded) {
          toast.success(`Video ready: ${job.lessonTitle}`, {
            duration: 8000,
            description: job.videoDurationSeconds
              ? `Video generated (${formatDuration(job.videoDurationSeconds)}). Click to open AI Video Studio.`
              : "Click to open AI Video Studio.",
            action: {
              label: "Open AI Video Studio",
              onClick: () => navigate(studioUrl),
            },
          });
        } else if (awaitingReview) {
          toast.info(`Video outline ready: ${job.lessonTitle}`, {
            duration: 8000,
            description: "Click to review outline in AI Video Studio.",
            action: {
              label: "Review Outline",
              onClick: () => navigate(studioUrl),
            },
          });
        } else {
          toast.error(`Video generation failed: ${job.lessonTitle}`, {
            duration: 8000,
            description: job.errorMessage || "Open AI Video Studio to retry.",
            action: {
              label: "Open Video Studio",
              onClick: () => navigate(studioUrl),
            },
          });
        }

        dispatch(
          addNotification({
            id: `video-gen-${job.jobId}-${job.status}`,
            type: "VIDEO_GENERATION",
            title: succeeded
              ? `AI Video Ready: ${job.lessonTitle}`
              : awaitingReview
                ? `AI Video Outline Ready: ${job.lessonTitle}`
                : `AI Video Generation Failed: ${job.lessonTitle}`,
            message: succeeded
              ? job.videoDurationSeconds
                ? `Video generated (${formatDuration(job.videoDurationSeconds)})${job.courseTitle ? ` for ${job.courseTitle}` : ""}. Click to review in AI Video Studio.`
                : "Click to review your generated video in AI Video Studio."
              : awaitingReview
                ? "Video outline is ready for review in AI Video Studio."
                : job.errorMessage || "Video generation encountered an error.",
            severity: succeeded ? "SUCCESS" : awaitingReview ? "INFO" : "ERROR",
            timestamp: new Date().toISOString(),
            actionUrl: studioUrl,
            metadata: {
              jobId: job.jobId,
              courseId: job.courseId,
              lessonId: job.lessonId,
            },
          }),
        );
        return;
      }

      if (succeeded) {
        toast.success(`Slides ready: ${job.lessonTitle}`, {
          duration: 8000,
          description: job.slideCount
            ? `${job.slideCount} slides generated. Click to open AI Slide Studio.`
            : "Click to open AI Slide Studio.",
          action: {
            label: "Open AI Slide Studio",
            onClick: () => navigate(studioUrl),
          },
        });
      } else {
        toast.error(`Slide generation failed: ${job.lessonTitle}`, {
          duration: 8000,
          description: job.errorMessage || "Open AI Slide Studio to retry.",
          action: {
            label: "Open Studio",
            onClick: () => navigate(studioUrl),
          },
        });
      }

      dispatch(
        addNotification({
          id: `slide-gen-${job.jobId}-${job.status}`,
          type: "SLIDE_GENERATION",
          title: succeeded
            ? `AI Slides Ready: ${job.lessonTitle}`
            : `AI Slide Generation Failed: ${job.lessonTitle}`,
          message: succeeded
            ? job.slideCount
              ? `${job.slideCount} slides generated${job.courseTitle ? ` for ${job.courseTitle}` : ""}. Click to review in AI Slide Studio.`
              : "Click to review your generated slides in AI Slide Studio."
            : job.errorMessage || "Slide generation encountered an error.",
          severity: succeeded ? "SUCCESS" : "ERROR",
          timestamp: new Date().toISOString(),
          actionUrl: studioUrl,
          metadata: {
            jobId: job.jobId,
            courseId: job.courseId,
            lessonId: job.lessonId,
          },
        }),
      );
    },
    [dispatch, navigate, queryClient],
  );

  useEffect(() => {
    for (const item of jobs) {
      if (
        (item.status === "SUCCEEDED" ||
          item.status === "FAILED" ||
          item.status === "AWAITING_REVIEW") &&
        seenActiveIdsRef.current.has(item.jobId) &&
        !notifiedIdsRef.current.has(item.jobId)
      ) {
        notifyCompletion(item);
      }
    }
  }, [jobs, notifyCompletion]);

  const mergeRemoteJobs = useCallback(
    (remoteJobs: LessonMediaJob[]) => {
      if (!remoteJobs || remoteJobs.length === 0) return;

      setJobs((prev) => {
        const byQueueKey = new Map<string, TrackedSlideJob>();
        for (const existing of prev) {
          byQueueKey.set(
            queueKey(existing.kind, existing.courseId, existing.lessonId),
            existing,
          );
        }

        for (const remote of remoteJobs) {
          const kind = resolveJobKind(remote.step);
          const key = queueKey(kind, remote.courseId, remote.lessonId);
          const prevItem = byQueueKey.get(key);
          const remoteIsActive = isJobActive(remote.status);

          if (remoteIsActive) {
            seenActiveIdsRef.current.add(remote.id);
          }

          const merged: TrackedSlideJob = {
            jobId: remote.id,
            kind,
            courseId: remote.courseId,
            lessonId: remote.lessonId,
            lessonTitle:
              prevItem?.lessonTitle ||
              remote.topicPrompt ||
              `Lesson #${remote.lessonId}`,
            courseTitle: prevItem?.courseTitle,
            step: remote.step ?? prevItem?.step,
            stage: remote.stage ?? prevItem?.stage,
            status: remote.status,
            progressPercent: remote.progressPercent ?? (remoteIsActive ? 0 : 100),
            statusMessage: remote.statusMessage,
            errorMessage: remote.errorMessage,
            slideCount:
              remote.slideDeck?.length || prevItem?.slideCount,
            videoDurationSeconds:
              remote.videoDurationSeconds ?? prevItem?.videoDurationSeconds,
            updatedAt: remote.updatedAt || new Date().toISOString(),
          };

          byQueueKey.set(key, merged);
        }

        return Array.from(byQueueKey.values())
          .sort((a, b) => Date.parse(b.updatedAt) - Date.parse(a.updatedAt))
          .slice(0, 20);
      });
    },
    [],
  );

  // Hydrate active/recent jobs on mount (e.g., after page reload)
  useEffect(() => {
    if (!enabled || shouldUseMockMediaAdapter()) return;
    let cancelled = false;
    const fetchRecent =
      lessonMediaApi.getRecentMediaJobs ?? lessonMediaApi.getRecentSlideJobs;
    void fetchRecent()
      .then((remote) => {
        if (!cancelled && remote.length > 0) {
          mergeRemoteJobs(remote);
        }
      })
      .catch(() => {
        // ignore transient network errors on initial hydration
      });
    return () => {
      cancelled = true;
    };
  }, [enabled, mergeRemoteJobs]);

  const hasActiveJobs = useMemo(
    () => jobs.some((j) => isJobActive(j.status)),
    [jobs],
  );

  // Poll every 3s ONLY while at least one tracked job is QUEUED or RUNNING
  useEffect(() => {
    if (!enabled || !hasActiveJobs || shouldUseMockMediaAdapter()) return;

    const pollOnce = async () => {
      const activeList = jobsRef.current.filter((j) => isJobActive(j.status));
      let remoteIds = new Set<string>();

      try {
        const fetchRecent =
          lessonMediaApi.getRecentMediaJobs ?? lessonMediaApi.getRecentSlideJobs;
        const remote = await fetchRecent();
        if (remote.length > 0) {
          mergeRemoteJobs(remote);
          remoteIds = new Set(remote.map((r) => r.id));
        }
      } catch {
        // fall through to per-job fallback below
      }

      const missingActive = activeList.filter((j) => !remoteIds.has(j.jobId));
      if (missingActive.length === 0) return;

      const fetched = await Promise.all(
        missingActive.map((item) => {
          const request = lessonMediaApi.getJobById
            ? lessonMediaApi.getJobById(item.jobId, item.courseId, item.lessonId)
            : lessonMediaApi.getLessonJob(item.courseId, item.lessonId);
          return request.catch(() => null);
        }),
      );
      const valid = fetched.filter((j): j is LessonMediaJob => Boolean(j));
      if (valid.length > 0) {
        mergeRemoteJobs(valid);
      }
    };

    const timer = window.setInterval(() => {
      void pollOnce();
    }, POLL_INTERVAL_MS);

    return () => window.clearInterval(timer);
  }, [enabled, hasActiveJobs, mergeRemoteJobs]);

  const trackJobs = useCallback(
    (inputs: TrackSlideJobInput[]) => {
      if (!enabled || inputs.length === 0) return;

      setJobs((prev) => {
        const byQueueKey = new Map<string, TrackedSlideJob>();
        for (const existing of prev) {
          byQueueKey.set(
            queueKey(existing.kind, existing.courseId, existing.lessonId),
            existing,
          );
        }

        for (const input of inputs) {
          const kind = input.kind ?? resolveJobKind(input.step);
          const status = input.status ?? "QUEUED";
          if (isJobActive(status)) {
            seenActiveIdsRef.current.add(input.jobId);
          }
          const key = queueKey(kind, input.courseId, input.lessonId);
          const prevItem = byQueueKey.get(key);
          const nextItem: TrackedSlideJob = {
            jobId: input.jobId,
            kind,
            courseId: input.courseId,
            lessonId: input.lessonId,
            lessonTitle:
              input.lessonTitle ||
              prevItem?.lessonTitle ||
              `Lesson #${input.lessonId}`,
            courseTitle: input.courseTitle ?? prevItem?.courseTitle,
            step: input.step ?? prevItem?.step,
            stage: input.stage ?? prevItem?.stage,
            status,
            progressPercent: input.progressPercent ?? (isJobActive(status) ? 0 : 100),
            statusMessage: input.statusMessage,
            errorMessage: input.errorMessage,
            slideCount: input.slideCount ?? prevItem?.slideCount,
            videoDurationSeconds:
              input.videoDurationSeconds ?? prevItem?.videoDurationSeconds,
            updatedAt: input.updatedAt ?? new Date().toISOString(),
          };
          byQueueKey.set(key, nextItem);
        }

        return Array.from(byQueueKey.values())
          .sort((a, b) => Date.parse(b.updatedAt) - Date.parse(a.updatedAt))
          .slice(0, 20);
      });
    },
    [enabled],
  );

  const dismissJob = useCallback((jobId: string) => {
    setJobs((prev) => prev.filter((j) => j.jobId !== jobId));
  }, []);

  const clearFinished = useCallback(() => {
    setJobs((prev) => prev.filter((j) => isJobActive(j.status)));
  }, []);

  const toggleExpanded = useCallback(() => {
    setIsExpanded((prev) => !prev);
  }, []);

  const value = useMemo<SlideGenerationQueueContextValue>(
    () => ({
      jobs: enabled ? jobs : [],
      isExpanded,
      setIsExpanded,
      toggleExpanded,
      trackJobs,
      dismissJob,
      clearFinished,
    }),
    [
      clearFinished,
      dismissJob,
      enabled,
      isExpanded,
      jobs,
      toggleExpanded,
      trackJobs,
    ],
  );

  return (
    <SlideGenerationQueueContext.Provider value={value}>
      {children}
    </SlideGenerationQueueContext.Provider>
  );
}

export function useSlideGenerationQueue(): SlideGenerationQueueContextValue {
  return useContext(SlideGenerationQueueContext);
}
