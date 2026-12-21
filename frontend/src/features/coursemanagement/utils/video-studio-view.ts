import { isPromptVideoJob, type LessonMediaJob } from "../types/lesson-media.types";

export type StudioView = "CREATE" | "REVIEW" | "PROGRESS" | "READY" | "FAILED";

export function isVideoJob(job?: LessonMediaJob | null) {
  return isPromptVideoJob(job) || job?.step === "VIDEO_COMPOSE" || job?.step === "REGENERATE_SLIDES";
}

export function resolveStudioView(job: LessonMediaJob | null | undefined, intent: {
  hasVideo?: boolean;
  create?: boolean;
  editingReview?: boolean;
  starting?: boolean;
  failed?: boolean;
  clarify?: boolean;
} = {}): StudioView {
  if (intent.starting) return "PROGRESS";
  if (isVideoJob(job)) {
    if (job?.status === "QUEUED" || job?.status === "RUNNING") return "PROGRESS";
    if (job?.status === "AWAITING_REVIEW" && !intent.editingReview) return "REVIEW";
  }
  if (intent.clarify || intent.create) return intent.failed ? "FAILED" : "CREATE";
  if (intent.failed || (isVideoJob(job) && job?.status === "FAILED")) return "FAILED";
  if (intent.hasVideo || (isVideoJob(job) && job?.status === "SUCCEEDED")) return "READY";
  return "CREATE";
}
