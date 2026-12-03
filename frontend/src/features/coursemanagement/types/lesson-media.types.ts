import type { OnlineSlideItem } from "@/features/coursemanagement/types/online-course.types";

export type MediaJobStatus = "QUEUED" | "RUNNING" | "SUCCEEDED" | "FAILED";

export type MediaJobStep =
  | "SLIDE_GENERATION"
  | "IMAGE_EXPORT_CHECK"
  | "TTS_NARRATION"
  | "VIDEO_COMPOSE"
  | "REGENERATE_SLIDES";

export interface TtsVoiceOption {
  id: string;
  label: string;
  accent: string;
  style: string;
}

export interface SlideAssetStatus {
  slideId: string;
  order: number;
  version: number;
  imageReady: boolean;
  overflowCheckPassed: boolean;
  audioDurationSeconds: number;
  voiceId: string;
}

export interface LessonMediaJob {
  id: string;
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
  updatedAt: string;
}
