import type { OnlineSlideItem } from "@/features/coursemanagement/types/online-course.types";
import type {
  DeckReviewStatus,
  OutlineUsageMode,
} from "@/features/coursemanagement/types/slide-studio.types";

export type MediaJobStatus = "QUEUED" | "RUNNING" | "AWAITING_REVIEW" | "SUCCEEDED" | "FAILED";

export type MediaJobStep =
  | "SLIDE_GENERATION"
  | "IMAGE_EXPORT_CHECK"
  | "TTS_NARRATION"
  | "VIDEO_COMPOSE"
  | "PROMPT_PLAN"
  | "PROMPT_VIDEO"
  | "REGENERATE_SLIDES";

export type VoiceGender = "FEMALE" | "MALE";

export interface TtsVoiceOption {
  id: string;
  label: string;
  accent: string;
  style: string;
  languageCode: string;
  gender: VoiceGender;
}

export interface PromptVideoOptions {
  language?: string;
  audience?: string;
  targetDurationSec?: number;
  voiceId?: string;
  voiceGender?: VoiceGender;
  review?: boolean;
}

export interface LessonOutline {
  title: string;
  hook: string;
  sections: Array<{
    id: string;
    purpose: string;
    title?: string;
    keyPoints: string[];
    visualIdea: string;
    estSec: number;
  }>;
  checkQuestion: { question: string; answer: string };
}

export interface PromptPlan {
  id: string;
  status: string;
  brief?: {
    decision: "ALLOW" | "REJECT" | "CLARIFY";
    topic?: string;
    language?: string;
    audience?: string;
    level?: string;
    targetDurationSec?: number;
    learningObjectives?: string[];
    tone?: string;
    clarifyQuestion?: string;
  };
  outline?: LessonOutline;
  storyboard?: { scenes: Array<{ id: string; sectionId: string; title: string }> };
  feedbackCount?: number;
}

export interface Chapter {
  title: string;
  startSeconds: number;
  sceneId?: string;
}

export type PromptVideoStage = "BRIEFING" | "OUTLINING" | "AWAITING_REVIEW" | "SCRIPTING"
  | "RECORDING" | "RENDERING" | "QUALITY_CHECK" | "DONE" | "FAILED";

export interface SlideAssetStatus {
  slideId: string;
  order: number;
  version: number;
  imageReady: boolean;
  overflowCheckPassed: boolean;
  audioDurationSeconds: number;
  voiceId: string;
  imageUrl?: string;
}

export interface LessonMediaJob {
  id: string;
  deckId?: string;
  deckVersion?: number;
  templateId?: string;
  outlineId?: string;
  outlineMode?: OutlineUsageMode;
  reviewStatus?: DeckReviewStatus;
  videoId?: string;
  videoUrl?: string;
  planId?: string;
  stage?: PromptVideoStage;
  warnings?: string[];
  subtitlesUrl?: string;
  chapters?: Chapter[];
  rendererVersion?: string;
  syncStatus?: "PENDING" | "SYNCED" | "FAILED";
  transcript?: import("./online-course.types").OnlineTranscriptCue[];
  courseId: string;
  lessonId: string;
  topicPrompt: string;
  objectives: string;
  step: MediaJobStep;
  status: MediaJobStatus;
  progressPercent: number;
  statusMessage: string;
  voiceId: string;
  version: number;
  slideDeck: OnlineSlideItem[];
  slideAssets: SlideAssetStatus[];
  pptxFilename?: string;
  pptxSizeBytes?: number;
  videoDurationSeconds?: number;
  errorMessage?: string;
  errorCode?: string;
  updatedAt: string;
}

export interface BatchSlideLessonItem {
  lessonId: string;
  topicPrompt: string;
  objectives?: string;
  slideCount?: number;
  outlineId?: string;
  outlineMode?: OutlineUsageMode;
}

export interface BatchGenerateSlidesPayload {
  courseId: string;
  templateId?: string;
  sharedOutlineId?: string;
  outlineMode?: OutlineUsageMode;
  aspectRatio?: import("@/features/coursemanagement/types/slide-studio.types").SlideAspectRatio;
  customPrompt?: string;
  voiceId?: string;
  lessons: BatchSlideLessonItem[];
}

export interface BatchGenerateSlidesResult {
  courseId: string;
  totalRequested: number;
  queuedCount: number;
  skippedActiveCount: number;
  jobs: LessonMediaJob[];
}

export function isPromptVideoJob(job?: LessonMediaJob | null): boolean {
  return job?.step === "PROMPT_PLAN" || job?.step === "PROMPT_VIDEO";
}
