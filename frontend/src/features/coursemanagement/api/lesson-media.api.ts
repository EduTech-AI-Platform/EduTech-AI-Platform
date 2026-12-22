import {
  normalizeCitation,
  type RawKnowledgeCitation,
} from "@/features/coursemanagement/types/knowledge-base.types";
import type {
  BatchGenerateSlidesPayload,
  BatchGenerateSlidesResult,
  Chapter,
  LessonMediaJob,
  PromptPlan,
  PromptVideoOptions,
  SlideAssetStatus,
  TtsVoiceOption,
  VoiceGender,
} from "@/features/coursemanagement/types/lesson-media.types";
import { isPromptVideoJob } from "@/features/coursemanagement/types/lesson-media.types";
import type {
  DeckReviewStatus,
  NarrationLanguage,
  OutlineUsageMode,
  SlideStyleConfig,
} from "@/features/coursemanagement/types/slide-studio.types";
import type {
  OnlineSlideItem,
  OnlineTranscriptCue,
} from "@/features/coursemanagement/types/online-course.types";
import { generatePptxArchive } from "@/features/coursemanagement/utils/pptx-exporter.utils";
import axiosInstance from "@/shared/api/axios";
import { isAxiosError } from "axios";

const MEDIA_JOBS_STORAGE_KEY = "edutech.lessonMediaJobs.v1";

export function shouldUseMockMediaAdapter(): boolean {
  return (
    import.meta.env.MODE === "test" ||
    import.meta.env.VITE_USE_MOCK_MEDIA === "true"
  );
}

/** Backend course/lesson IDs are database IDs, never hashes of mock identifiers. */
export function toNumericMediaId(rawId: string): number {
  const value = Number(rawId);
  if (!/^\d+$/.test(rawId) || !Number.isSafeInteger(value) || value <= 0) {
    throw new Error("Save a real course and lesson before generating media.");
  }
  return value;
}

export const TTS_VOICE_OPTIONS: TtsVoiceOption[] = [
  {
    id: "en-US-Wavenet-F",
    label: "WaveNet F (US English · Female)",
    accent: "American",
    style: "Female",
    languageCode: "en-US",
    gender: "FEMALE",
  },
  {
    id: "en-US-Wavenet-D",
    label: "WaveNet D (US English · Male)",
    accent: "American",
    style: "Male",
    languageCode: "en-US",
    gender: "MALE",
  },
  {
    id: "en-GB-Wavenet-C",
    label: "WaveNet C (UK English · Female)",
    accent: "British",
    style: "Female",
    languageCode: "en-GB",
    gender: "FEMALE",
  },
  {
    id: "vi-VN-Wavenet-A",
    label: "WaveNet A (Vietnamese · Female)",
    accent: "Vietnamese",
    style: "Female",
    languageCode: "vi-VN",
    gender: "FEMALE",
  },
  {
    id: "en-GB-Wavenet-B",
    label: "WaveNet B (UK English · Male)",
    accent: "British",
    style: "Male",
    languageCode: "en-GB",
    gender: "MALE",
  },
  {
    id: "vi-VN-Wavenet-B",
    label: "WaveNet B (Vietnamese · Male)",
    accent: "Vietnamese",
    style: "Male",
    languageCode: "vi-VN",
    gender: "MALE",
  },
];

export function resolveVoiceOption(language?: string, voiceGender?: VoiceGender): TtsVoiceOption {
  const normalizedLang = (language ?? "").trim().toLowerCase();
  const family = normalizedLang.split("-", 2)[0];
  if (voiceGender) {
    const exactWithGender = normalizedLang
      ? TTS_VOICE_OPTIONS.find(
          (v) => v.languageCode.toLowerCase() === normalizedLang && v.gender === voiceGender,
        )
      : undefined;
    if (exactWithGender) return exactWithGender;

    const familyWithGender = family
      ? TTS_VOICE_OPTIONS.find(
          (v) => v.languageCode.toLowerCase().startsWith(`${family}-`) && v.gender === voiceGender,
        )
      : undefined;
    if (familyWithGender) return familyWithGender;
  }
  if (normalizedLang) {
    const exact = TTS_VOICE_OPTIONS.find((v) => v.languageCode.toLowerCase() === normalizedLang);
    if (exact) return exact;
    const byFamily = TTS_VOICE_OPTIONS.find((v) =>
      v.languageCode.toLowerCase().startsWith(`${family}-`),
    );
    if (byFamily) return byFamily;
  }
  if (voiceGender) {
    const byGender = TTS_VOICE_OPTIONS.find((v) => v.gender === voiceGender);
    if (byGender) return byGender;
  }
  return TTS_VOICE_OPTIONS[0];
}

function readJobs(): Record<string, LessonMediaJob> {
  if (typeof window === "undefined" || !window.localStorage) {
    return {};
  }
  const raw = window.localStorage.getItem(MEDIA_JOBS_STORAGE_KEY);
  if (!raw) return {};
  try {
    const parsed = JSON.parse(raw) as Record<string, LessonMediaJob>;
    return parsed && typeof parsed === "object" ? parsed : {};
  } catch {
    return {};
  }
}

function writeJobs(jobs: Record<string, LessonMediaJob>): void {
  if (typeof window === "undefined" || !window.localStorage) {
    return;
  }
  window.localStorage.setItem(MEDIA_JOBS_STORAGE_KEY, JSON.stringify(jobs));
}

function jobKey(courseId: string, lessonId: string): string {
  return `${courseId}::${lessonId}`;
}

function estimateNarrationSeconds(script: string): number {
  const words = script.trim().split(/\s+/).filter(Boolean).length;
  return Math.max(15, Math.round((words / 2.4) * 1.1));
}

function formatCueTimestamp(totalSeconds: number): string {
  const mins = Math.floor(totalSeconds / 60);
  const secs = totalSeconds % 60;
  return `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
}

interface BackendCue {
  startSeconds: number;
  text: string;
  sceneId?: string;
  beatId?: string;
}

export function transcriptFromCues(cues: BackendCue[]): OnlineTranscriptCue[] {
  return cues.map(cue => ({
    timestamp: formatCueTimestamp(Math.floor(cue.startSeconds)),
    text: cue.text,
    ...(cue.sceneId && { sceneId: cue.sceneId, beatId: cue.beatId, startSeconds: cue.startSeconds }),
  }));
}

export function buildTranscriptFromSlides(
  slides: OnlineSlideItem[],
): OnlineTranscriptCue[] {
  let cursor = 0;
  return slides.map((slide) => {
    const cue = {
      timestamp: formatCueTimestamp(cursor),
      text: `${slide.title}: ${slide.narrationScript}`,
    };
    cursor += slide.durationSeconds ?? estimateNarrationSeconds(slide.narrationScript);
    return cue;
  });
}

interface BackendMediaJobResponse {
  id: string;
  videoId?: string;
  videoUrl?: string;
  planId?: string;
  stage?: LessonMediaJob["stage"];
  warnings?: string[];
  subtitlesUrl?: string;
  chapters?: Chapter[];
  rendererVersion?: string;
  syncStatus?: "PENDING" | "SYNCED" | "FAILED";
  transcript?: BackendCue[];
  deckId?: string;
  deckVersion?: number;
  templateId?: string;
  outlineId?: string;
  outlineMode?: OutlineUsageMode;
  reviewStatus?: DeckReviewStatus;
  courseId: number | string;
  lessonId: number | string;
  topicPrompt?: string;
  objectives?: string;
  step: LessonMediaJob["step"];
  status: LessonMediaJob["status"];
  progressPercent: number;
  statusMessage?: string;
  voiceId?: string;
  version: number;
  slideDeck?: Array<{
    id: string;
    order: number;
    title: string;
    subtitle?: string;
    bullets: string[];
    narrationScript: string;
    visualHint?: string;
    layoutKey?: string | null;
    style?: SlideStyleConfig | null;
    durationSeconds?: number;
    citations?: RawKnowledgeCitation[];
  }>;
  slideAssets?: Array<{
    slideId: string;
    order: number;
    version: number;
    imageReady: boolean;
    overflowCheckPassed: boolean;
    audioDurationSeconds?: number;
    voiceId?: string;
    imageUrl?: string;
  }>;
  pptxFilename?: string;
  pptxSizeBytes?: number;
  videoDurationSeconds?: number;
  errorMessage?: string;
  errorCode?: string;
  updatedAt: string;
}

function mapBackendJob(
  dto: BackendMediaJobResponse,
  origCourseId?: string,
  origLessonId?: string,
): LessonMediaJob {
  return {
    id: dto.id,
    deckId: dto.deckId,
    deckVersion: dto.deckVersion,
    templateId: dto.templateId,
    outlineId: dto.outlineId,
    outlineMode: dto.outlineMode,
    reviewStatus: dto.reviewStatus,
    videoId: dto.videoId,
    videoUrl: dto.videoUrl,
    planId: dto.planId,
    stage: dto.stage,
    warnings: dto.warnings,
    subtitlesUrl: dto.subtitlesUrl,
    chapters: dto.chapters,
    rendererVersion: dto.rendererVersion,
    syncStatus: dto.syncStatus,
    transcript: dto.transcript ? transcriptFromCues(dto.transcript) : undefined,
    courseId: origCourseId ?? String(dto.courseId),
    lessonId: origLessonId ?? String(dto.lessonId),
    topicPrompt: dto.topicPrompt ?? "",
    objectives: dto.objectives ?? "",
    step: dto.step,
    status: dto.status,
    progressPercent: dto.progressPercent ?? 0,
    statusMessage: dto.statusMessage ?? "",
    voiceId: dto.voiceId ?? TTS_VOICE_OPTIONS[0].id,
    version: dto.version ?? 1,
    slideDeck: (dto.slideDeck ?? []).map((s) => ({
      id: s.id,
      order: s.order,
      title: s.title,
      subtitle: s.subtitle,
      bullets: s.bullets ?? [],
      narrationScript: s.narrationScript,
      visualHint: s.visualHint,
      layoutKey: s.layoutKey ?? null,
      style: s.style ?? null,
      durationSeconds: s.durationSeconds,
      citations: Array.isArray(s.citations)
        ? s.citations.map(normalizeCitation)
        : undefined,
    })),
    slideAssets: (dto.slideAssets ?? []).map((a) => ({
      slideId: a.slideId,
      order: a.order,
      version: a.version,
      imageReady: Boolean(a.imageReady),
      overflowCheckPassed: Boolean(a.overflowCheckPassed),
      audioDurationSeconds: a.audioDurationSeconds ?? 30,
      voiceId: a.voiceId ?? dto.voiceId ?? TTS_VOICE_OPTIONS[0].id,
      imageUrl: a.imageUrl,
    })),
    pptxFilename: dto.pptxFilename,
    pptxSizeBytes: dto.pptxSizeBytes,
    videoDurationSeconds: dto.videoDurationSeconds,
    errorMessage: dto.errorMessage,
    errorCode: dto.errorCode,
    updatedAt: dto.updatedAt,
  };
}

async function pollJobUntilSettled(
  jobId: string,
  origCourseId: string,
  origLessonId: string,
  onProgress?: (job: LessonMediaJob) => void,
  timeoutMs = 20 * 60 * 1000,
): Promise<LessonMediaJob> {
  const started = Date.now();
  while (Date.now() - started < timeoutMs) {
    const res = await axiosInstance.get<BackendMediaJobResponse>(
      `/v1/lesson-media/jobs/${jobId}`,
    );
    const mapped = mapBackendJob(res.data, origCourseId, origLessonId);
    onProgress?.(mapped);
    if (mapped.status === "SUCCEEDED" || mapped.status === "FAILED" || mapped.status === "AWAITING_REVIEW") {
      return mapped;
    }
    await new Promise((resolve) => setTimeout(resolve, 900));
  }
  throw new Error("Timed out waiting for media generation job to finish.");
}

type PromptJobProgress = (job: LessonMediaJob) => void;
const mockPromptVideo = () => import.meta.env.VITE_USE_MOCK_MEDIA === "true";

async function settlePromptJob(dto: BackendMediaJobResponse, onProgress?: PromptJobProgress) {
  const job = mapBackendJob(dto);
  onProgress?.(job);
  const settled = job.status === "QUEUED" || job.status === "RUNNING"
    ? await pollJobUntilSettled(job.id, job.courseId, job.lessonId, onProgress)
    : job;
  if (settled.status === "FAILED") throw new Error(settled.errorMessage || "Prompt video generation failed.");
  return settled;
}

function saveMockPromptJob(job: LessonMediaJob) {
  const jobs = readJobs();
  const key = jobKey(job.courseId, job.lessonId);
  if (jobs[key] && !isPromptVideoJob(jobs[key])) jobs[`saved:${key}`] = jobs[key];
  writeJobs({ ...jobs, [key]: job });
  return job;
}

function mockPromptJob(planId: string) {
  const job = Object.values(readJobs()).find(candidate => candidate.planId === planId);
  if (!job) throw new Error("Video plan unavailable.");
  return job;
}

function finishMockPromptJob(job: LessonMediaJob, plan: PromptPlan) {
  const sections = plan.outline?.sections ?? [];
  const duration = plan.brief?.targetDurationSec ?? 120;
  const chapters = sections.map((section, index) => ({
    sceneId: section.id, title: section.purpose, startSeconds: duration * index / sections.length,
  }));
  const transcript = transcriptFromCues(chapters.map((chapter, index) => ({
    ...chapter, beatId: `${chapter.sceneId}-beat`, text: sections[index].keyPoints.join(" "),
  })));
  return saveMockPromptJob({
    ...job, step: "PROMPT_VIDEO", stage: "DONE", status: "SUCCEEDED",
    progressPercent: 100, statusMessage: "Video preview ready.", version: job.version + 1,
    rendererVersion: "chromium-timeline-v3", videoDurationSeconds: duration, chapters, transcript
  });
}

export const lessonMediaApi = {
  async getVersions(deckId: string): Promise<VideoVersion[]> {
    if (shouldUseMockMediaAdapter()) return [];
    return (await axiosInstance.get<VideoVersion[]>(`/v1/lesson-media/decks/${deckId}/versions`)).data;
  },
  async rollback(deckId: string, version: number): Promise<LessonMediaJob> {
    const res = await axiosInstance.post<BackendMediaJobResponse>(`/v1/lesson-media/decks/${deckId}/rollback/${version}`);
    return mapBackendJob(res.data);
  },
  async retrySync(jobId: string): Promise<LessonMediaJob> {
    const res = await axiosInstance.post<BackendMediaJobResponse>(`/v1/lesson-media/jobs/${jobId}/retry-sync`);
    return mapBackendJob(res.data);
  },
  async getVideoStreamUrl(videoId: string): Promise<string> {
    const res = await axiosInstance.post<{ url: string }>(`/v1/lesson-media/videos/${videoId}/ticket`);
    const base = new URL(axiosInstance.defaults.baseURL ?? "/api", window.location.origin);
    return new URL(res.data.url, base).toString();
  },

  async getLessonJob(
    courseId: string,
    lessonId: string,
  ): Promise<LessonMediaJob | null> {
    if (shouldUseMockMediaAdapter()) {
      const jobs = readJobs();
      return jobs[jobKey(courseId, lessonId)] ?? null;
    }

    const numCourseId = toNumericMediaId(courseId);
    const numLessonId = toNumericMediaId(lessonId);
    try {
      const res = await axiosInstance.get<BackendMediaJobResponse>(
        `/v1/lesson-media/lessons/${numCourseId}/${numLessonId}/job`,
      );
      return mapBackendJob(res.data, courseId, lessonId);
    } catch (err) {
      if (isAxiosError(err) && err.response?.status === 404) {
        return null;
      }
      throw err;
    }
  },

  async getCourseSlideJobs(
    courseId: string,
    lessonIds: string[],
  ): Promise<LessonMediaJob[]> {
    if (lessonIds.length === 0) return [];

    if (shouldUseMockMediaAdapter()) {
      const jobs = readJobs();
      return lessonIds
        .map((lessonId) => jobs[jobKey(courseId, lessonId)])
        .filter((job): job is LessonMediaJob => Boolean(job));
    }

    if (!/^\d+$/.test(courseId)) return [];
    const numericLessonIds = lessonIds.filter((id) => /^\d+$/.test(id));
    if (numericLessonIds.length === 0) return [];

    try {
      const res = await axiosInstance.get<BackendMediaJobResponse[]>(
        `/v1/lesson-media/courses/${Number(courseId)}/jobs`,
        {
          params: {
            lessonIds: numericLessonIds.join(","),
          },
        },
      );
      return (res.data ?? []).map((dto) =>
        mapBackendJob(dto, courseId, String(dto.lessonId)),
      );
    } catch (err) {
      if (isAxiosError(err) && err.response?.status === 404) {
        return [];
      }
      throw err;
    }
  },

  async getRecentSlideJobs(): Promise<LessonMediaJob[]> {
    if (shouldUseMockMediaAdapter()) {
      return Object.values(readJobs()).filter((j) => j.step === "SLIDE_GENERATION");
    }

    try {
      const res = await axiosInstance.get<BackendMediaJobResponse[]>(
        "/v1/lesson-media/jobs/slides/recent",
      );
      return (res.data ?? []).map((dto) => mapBackendJob(dto));
    } catch (err) {
      if (
        isAxiosError(err) &&
        (err.response?.status === 404 ||
          err.response?.status === 401 ||
          err.response?.status === 403)
      ) {
        return [];
      }
      throw err;
    }
  },

  async getRecentMediaJobs(): Promise<LessonMediaJob[]> {
    if (shouldUseMockMediaAdapter()) {
      return Object.values(readJobs()).filter(
        (j) =>
          j.step === "SLIDE_GENERATION" ||
          j.step === "VIDEO_COMPOSE" ||
          j.step === "REGENERATE_SLIDES" ||
          j.step === "PROMPT_PLAN" ||
          j.step === "PROMPT_VIDEO",
      );
    }

    try {
      const res = await axiosInstance.get<BackendMediaJobResponse[]>(
        "/v1/lesson-media/jobs/recent",
      );
      return (res.data ?? []).map((dto) => mapBackendJob(dto));
    } catch (err) {
      if (isAxiosError(err) && err.response?.status === 404) {
        return lessonMediaApi.getRecentSlideJobs();
      }
      if (
        isAxiosError(err) &&
        (err.response?.status === 401 || err.response?.status === 403)
      ) {
        return [];
      }
      throw err;
    }
  },

  async getJobById(
    jobId: string,
    courseId?: string,
    lessonId?: string,
  ): Promise<LessonMediaJob | null> {
    if (shouldUseMockMediaAdapter()) {
      return Object.values(readJobs()).find((j) => j.id === jobId) ?? null;
    }

    try {
      const res = await axiosInstance.get<BackendMediaJobResponse>(
        `/v1/lesson-media/jobs/${jobId}`,
      );
      return mapBackendJob(res.data, courseId, lessonId);
    } catch (err) {
      if (isAxiosError(err) && err.response?.status === 404) {
        return null;
      }
      throw err;
    }
  },

  async generateSlidesBatch(
    payload: BatchGenerateSlidesPayload,
  ): Promise<BatchGenerateSlidesResult> {
    if (shouldUseMockMediaAdapter()) {
      const jobs: LessonMediaJob[] = [];
      for (const item of payload.lessons) {
        const job = await lessonMediaApi.generateSlides({
          courseId: payload.courseId,
          lessonId: item.lessonId,
          topicPrompt: item.topicPrompt,
          objectives: item.objectives ?? "",
          customPrompt: payload.customPrompt,
          templateId: payload.templateId,
          outlineId: item.outlineId ?? payload.sharedOutlineId,
          outlineMode: item.outlineMode ?? payload.outlineMode,
          aspectRatio: payload.aspectRatio,
          slideCount: item.slideCount ?? 6,
          voiceId: payload.voiceId,
        });
        jobs.push(job);
      }
      return {
        courseId: payload.courseId,
        totalRequested: jobs.length,
        queuedCount: jobs.length,
        skippedActiveCount: 0,
        jobs,
      };
    }

    const res = await axiosInstance.post<{
      courseId: number | string;
      totalRequested: number;
      queuedCount: number;
      skippedActiveCount: number;
      jobs: BackendMediaJobResponse[];
    }>("/v1/lesson-media/jobs/slides/batch", {
      courseId: toNumericMediaId(payload.courseId),
      ...(payload.templateId ? { templateId: payload.templateId } : {}),
      ...(payload.sharedOutlineId ? { sharedOutlineId: payload.sharedOutlineId } : {}),
      ...(payload.outlineMode ? { outlineMode: payload.outlineMode } : {}),
      ...(payload.aspectRatio ? { aspectRatio: payload.aspectRatio } : {}),
      ...(payload.customPrompt?.trim()
        ? { customPrompt: payload.customPrompt.trim() }
        : {}),
      ...(payload.voiceId ? { voiceId: payload.voiceId } : {}),
      lessons: payload.lessons.map((item) => ({
        lessonId: toNumericMediaId(item.lessonId),
        topicPrompt: item.topicPrompt.trim(),
        ...(item.objectives?.trim()
          ? { objectives: item.objectives.trim() }
          : {}),
        ...(item.slideCount != null ? { slideCount: item.slideCount } : {}),
        ...(item.outlineId ? { outlineId: item.outlineId } : {}),
        ...(item.outlineMode ? { outlineMode: item.outlineMode } : {}),
      })),
    });

    return {
      courseId: payload.courseId,
      totalRequested: res.data.totalRequested,
      queuedCount: res.data.queuedCount,
      skippedActiveCount: res.data.skippedActiveCount,
      jobs: (res.data.jobs ?? []).map((dto) =>
        mapBackendJob(dto, payload.courseId, String(dto.lessonId)),
      ),
    };
  },

  async generateSlides(params: {
    courseId: string;
    lessonId: string;
    topicPrompt: string;
    objectives: string;
    inputType?: "SYSTEM_SLIDES" | "PROMPT";
    outputStyle?: "SLIDE_ANIMATED" | "WEB_ANIMATED";
    customInstructions?: string;
    customPrompt?: string;
    narrationLanguage?: NarrationLanguage;
    templateId?: string;
    outlineId?: string;
    outlineOverrideText?: string;
    outlineMode?: OutlineUsageMode;
    aspectRatio?: import("@/features/coursemanagement/types/slide-studio.types").SlideAspectRatio;
    slideCount?: number;
    voiceId?: string;
    useKnowledgeBase?: boolean;
    knowledgeDocumentIds?: string[];
    onProgress?: (job: LessonMediaJob) => void;
  }): Promise<LessonMediaJob> {
    if (!shouldUseMockMediaAdapter()) {
      const res = await axiosInstance.post<BackendMediaJobResponse>(
        "/v1/lesson-media/jobs/slides",
        {
          courseId: toNumericMediaId(params.courseId),
          lessonId: toNumericMediaId(params.lessonId),
          topicPrompt: params.topicPrompt,
          objectives: params.objectives,
          inputType: params.inputType,
          outputStyle: params.outputStyle,
          customInstructions: params.customInstructions,
          ...(params.narrationLanguage ? { narrationLanguage: params.narrationLanguage } : {}),
          ...(params.customPrompt?.trim()
            ? { customPrompt: params.customPrompt.trim() }
            : {}),
          ...(params.templateId ? { templateId: params.templateId } : {}),
          ...(params.outlineId ? { outlineId: params.outlineId } : {}),
          ...(params.outlineOverrideText?.trim()
            ? { outlineOverrideText: params.outlineOverrideText.trim() }
            : {}),
          ...(params.outlineId && params.outlineMode
            ? { outlineMode: params.outlineMode }
            : {}),
          ...(params.aspectRatio ? { aspectRatio: params.aspectRatio } : {}),
          ...(params.useKnowledgeBase ? { useKnowledgeBase: true } : {}),
          ...(params.knowledgeDocumentIds?.length
            ? { knowledgeDocumentIds: params.knowledgeDocumentIds }
            : {}),
          slideCount: params.slideCount ?? 4,
          voiceId: params.voiceId ?? TTS_VOICE_OPTIONS[0].id,
        },
      );
      const initial = mapBackendJob(res.data, params.courseId, params.lessonId);
      params.onProgress?.(initial);
      const settled = await pollJobUntilSettled(
        initial.id,
        params.courseId,
        params.lessonId,
        params.onProgress,
      );
      if (settled.status === "FAILED") {
        throw new Error(settled.errorMessage || "Slide generation failed.");
      }
      return settled;
    }

    const count = Math.min(8, Math.max(2, params.slideCount ?? 4));
    const baseTopic = params.topicPrompt.trim() || "Core Engineering Concepts";
    const objectiveLines = params.objectives
      .split(/\n|;/)
      .map((line) => line.trim())
      .filter(Boolean);

    const templates = [
      {
        title: `${baseTopic}: Overview & Motivation`,
        subtitle: "Why this concept matters in production architectures",
        bullets: [
          objectiveLines[0] ?? `Understand the core principles behind ${baseTopic}.`,
          "Identify common bottlenecks and anti-patterns in legacy workflows.",
          "Establish clear design goals before writing implementation code.",
        ],
        narration: `Welcome to this lesson on ${baseTopic}. We will start by clarifying the real-world problem it solves and the design criteria that guide our implementation.`,
        visualHint: "Architecture overview diagram with key components",
      },
      {
        title: `Key Mechanics of ${baseTopic}`,
        subtitle: "How components collaborate step by step",
        bullets: [
          objectiveLines[1] ?? "Break the workflow into deterministic, testable stages.",
          "Separate synchronous API contracts from asynchronous background processing.",
          "Validate inputs early using strict schemas and explicit boundaries.",
        ],
        narration: `Next, let's examine how ${baseTopic} operates under the hood—separating fast user-facing interactions from resilient background tasks.`,
        visualHint: "Sequence flow diagram across client, API, and worker",
      },
      {
        title: "Practical Implementation & Trade-offs",
        subtitle: "Production checklists and failure handling",
        bullets: [
          objectiveLines[2] ?? "Apply idempotent retries and clear failure states.",
          "Monitor throughput, latency, and validation metrics continuously.",
          "Document rollback and recovery paths for operational safety.",
        ],
        narration: `In production environments, reliability comes from handling partial failures gracefully. Let's review the verification gates and trade-offs to keep in mind.`,
        visualHint: "Side-by-side comparison table and checklist",
      },
      {
        title: "Summary & Key Takeaways",
        subtitle: "Preparing for hands-on practice",
        bullets: [
          `${baseTopic} succeeds when contracts and boundaries stay explicit.`,
          "Verify outputs automatically before moving to the next pipeline stage.",
          "Apply these patterns in the upcoming quiz or lab exercise.",
        ],
        narration: `To wrap up, remember to validate every stage, keep boundaries clean, and test edge cases early. You are ready for the next activity!`,
        visualHint: "3-pillar recap summary card",
      },
    ];

    const slideDeck: OnlineSlideItem[] = Array.from({ length: count }).map((_, index) => {
      const tpl = templates[index % templates.length];
      const suffix = index >= templates.length ? ` (Part ${index + 1})` : "";
      const narration = params.narrationLanguage === "VI"
        ? `Ở phần này, chúng ta cùng tìm hiểu chủ đề ${tpl.title}. Hãy xác định ý chính và giải thích vì sao nội dung này quan trọng. Khi xem ví dụ, hãy theo dõi đầu vào, từng bước xử lý và kết quả. Thử thay đổi một điều kiện và dự đoán kết quả mới. Cuối cùng, hãy tóm tắt ý chính và nêu một tình huống có thể áp dụng.`
        : params.narrationLanguage === "EN"
          ? tpl.narration + " Identify the main idea and explain why it matters. Trace the steps and predict what changes if one condition is different. Summarize the takeaway and describe where you can apply it."
          : tpl.narration;
      const durationSeconds = estimateNarrationSeconds(narration);
      return {
        id: `slide-ai-${Date.now().toString(36)}-${index + 1}`,
        order: index + 1,
        title: `${tpl.title}${suffix}`,
        subtitle: tpl.subtitle,
        bullets: tpl.bullets,
        narrationScript: narration,
        visualHint: tpl.visualHint,
        durationSeconds,
      };
    });

    const jobs = readJobs();
    const existing = jobs[jobKey(params.courseId, params.lessonId)];
    const requestedVoice = params.voiceId ?? existing?.voiceId;
    const voiceId = params.narrationLanguage === "VI" ? "vi-VN-Wavenet-A"
      : params.narrationLanguage === "EN"
        ? TTS_VOICE_OPTIONS.find((voice) => voice.id === requestedVoice && voice.id.startsWith("en-"))?.id ?? TTS_VOICE_OPTIONS[0].id
        : requestedVoice ?? TTS_VOICE_OPTIONS[0].id;
    const version = (existing?.version ?? 0) + 1;

    const pptx = generatePptxArchive(baseTopic, slideDeck);

    const job: LessonMediaJob = {
      id: `job-${Date.now().toString(36)}`,
      deckId: existing?.deckId ?? `deck-${Date.now().toString(36)}`,
      courseId: params.courseId,
      lessonId: params.lessonId,
      topicPrompt: baseTopic,
      objectives: params.objectives,
      step: "SLIDE_GENERATION",
      status: "SUCCEEDED",
      progressPercent: 100,
      statusMessage: `Generated ${slideDeck.length} slides and built ${pptx.filename} (${Math.max(1, Math.round(pptx.bytes.byteLength / 1024))} KB).`,
      voiceId,
      version,
      slideDeck,
      pptxFilename: pptx.filename,
      pptxSizeBytes: pptx.bytes.byteLength,
      slideAssets: slideDeck.map((slide) => ({
        slideId: slide.id,
        order: slide.order,
        version,
        imageReady: true,
        overflowCheckPassed: true,
        audioDurationSeconds: slide.durationSeconds ?? 30,
        voiceId,
      })),
      updatedAt: new Date().toISOString(),
    };

    jobs[jobKey(params.courseId, params.lessonId)] = job;
    writeJobs(jobs);
    return job;
  },

  async updateDeckSlides(params: {
    courseId: string;
    lessonId: string;
    deckId: string;
    version?: number;
    slides: OnlineSlideItem[];
  }): Promise<LessonMediaJob> {
    if (shouldUseMockMediaAdapter()) {
      const jobs = readJobs();
      const existing = jobs[jobKey(params.courseId, params.lessonId)];
      const nextVersion = (existing?.version ?? 1) + 1;
      const updated: LessonMediaJob = {
        ...(existing ?? {
          id: `job-${Date.now().toString(36)}`,
          deckId: params.deckId,
          courseId: params.courseId,
          lessonId: params.lessonId,
          topicPrompt: "Lesson Deck",
          objectives: "",
          step: "SLIDE_GENERATION",
          status: "SUCCEEDED",
          progressPercent: 100,
          voiceId: TTS_VOICE_OPTIONS[0].id,
          slideAssets: [],
        }),
        version: nextVersion,
        slideDeck: params.slides,
        statusMessage: `Updated ${params.slides.length} slide(s) (v${nextVersion}).`,
        updatedAt: new Date().toISOString(),
      };
      jobs[jobKey(params.courseId, params.lessonId)] = updated;
      writeJobs(jobs);
      return updated;
    }

    const res = await axiosInstance.put<BackendMediaJobResponse>(
      `/v1/lesson-media/decks/${params.deckId}/slides`,
      {
        version: params.version,
        slides: params.slides.map((s, idx) => ({
          id: s.id,
          order: idx + 1,
          title: s.title,
          subtitle: s.subtitle ?? "",
          bullets: s.bullets.map((b) => b.trim()).filter(Boolean),
          narrationScript: s.narrationScript,
          visualHint: s.visualHint ?? "",
        })),
      },
    );
    return mapBackendJob(res.data, params.courseId, params.lessonId);
  },

  async exportSlideImages(params: {
    courseId: string;
    lessonId: string;
    deckId: string;
    onProgress?: (job: LessonMediaJob) => void;
  }): Promise<LessonMediaJob> {
    if (shouldUseMockMediaAdapter()) {
      const jobs = readJobs();
      const existing = jobs[jobKey(params.courseId, params.lessonId)];
      if (!existing) {
        throw new Error("Generate slides before exporting images.");
      }
      const updated: LessonMediaJob = {
        ...existing,
        step: "IMAGE_EXPORT_CHECK",
        status: "SUCCEEDED",
        progressPercent: 100,
        statusMessage: `Exported and verified ${existing.slideDeck.length} slide images.`,
        slideAssets: existing.slideDeck.map((s) => ({
          slideId: s.id,
          order: s.order,
          version: existing.version,
          imageReady: true,
          overflowCheckPassed: s.bullets.length <= 6 && s.title.length <= 120,
          audioDurationSeconds: s.durationSeconds ?? 30,
          voiceId: existing.voiceId,
        })),
        updatedAt: new Date().toISOString(),
      };
      jobs[jobKey(params.courseId, params.lessonId)] = updated;
      writeJobs(jobs);
      return updated;
    }

    const res = await axiosInstance.post<BackendMediaJobResponse>(
      "/v1/lesson-media/jobs/export-images",
      { deckId: params.deckId },
    );
    const initial = mapBackendJob(res.data, params.courseId, params.lessonId);
    params.onProgress?.(initial);
    const settled = await pollJobUntilSettled(
      initial.id,
      params.courseId,
      params.lessonId,
      params.onProgress,
    );
    if (settled.status === "FAILED") {
      throw new Error(settled.errorMessage || "Slide image export failed.");
    }
    return settled;
  },

  async downloadDeckPptx(deckId: string, fallbackFilename = "slides.pptx"): Promise<string> {
    const res = await axiosInstance.get<Blob>(
      `/v1/lesson-media/decks/${deckId}/pptx`,
      { responseType: "blob" },
    );
    const disposition = String(res.headers["content-disposition"] ?? "");
    const match = disposition.match(/filename="?([^"]+)"?/i);
    const filename = match?.[1] || fallbackFilename;

    const url = URL.createObjectURL(res.data);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = filename;
    document.body.appendChild(anchor);
    anchor.click();
    anchor.remove();
    URL.revokeObjectURL(url);
    return filename;
  },

  async fetchSlideImageObjectUrl(imageUrl: string): Promise<string> {
    const normalizedPath = imageUrl.startsWith("/api/")
      ? imageUrl.slice(4)
      : imageUrl;
    const res = await axiosInstance.get<Blob>(normalizedPath, {
      responseType: "blob",
    });
    return URL.createObjectURL(res.data);
  },

  async getSavedSlideDeck(courseId: string, lessonId: string): Promise<LessonMediaJob | null> {
    if (shouldUseMockMediaAdapter()) {
      const jobs = readJobs();
      const key = jobKey(courseId, lessonId);
      return isPromptVideoJob(jobs[key]) ? jobs[`saved:${key}`] ?? null : jobs[key] ?? null;
    }
    try {
      const res = await axiosInstance.get<BackendMediaJobResponse>(
        `/v1/lesson-media/lessons/${toNumericMediaId(courseId)}/${toNumericMediaId(lessonId)}/saved-slides`,
      );
      return mapBackendJob(res.data, courseId, lessonId);
    } catch (err) {
      if (isAxiosError(err) && err.response?.status === 404) return null;
      throw err;
    }
  },

  async generatePromptVideo(params: {
    courseId: string;
    lessonId: string;
    prompt: string;
    lessonTitle?: string;
    lessonSummary?: string;
    options?: PromptVideoOptions;
    useKnowledgeBase?: boolean;
    knowledgeDocumentIds?: string[];
    onProgress?: PromptJobProgress;
  }): Promise<LessonMediaJob> {
    const {
      courseId,
      lessonId,
      prompt,
      lessonTitle,
      lessonSummary,
      options,
      useKnowledgeBase,
      knowledgeDocumentIds,
      onProgress,
    } = params;
    if (mockPromptVideo()) {
      const planId = crypto.randomUUID();
      const duration = options?.targetDurationSec ?? 120;
      const plan: PromptPlan = {
        id: planId, status: options?.review ? "AWAITING_REVIEW" : "DONE", feedbackCount: 0,
        brief: { decision: "ALLOW", topic: prompt, ...options, targetDurationSec: duration },
        outline: {
          title: prompt, hook: "Where would you use this idea?",
          sections: [
            { id: "sc1", purpose: "EXAMPLE", keyPoints: [`Work through a concrete example of ${prompt}.`], visualIdea: "Show the example step by step.", estSec: duration / 2 },
            { id: "sc2", purpose: "RECAP", keyPoints: ["Review the important steps."], visualIdea: "Checklist", estSec: duration / 4 },
            { id: "sc3", purpose: "QUIZ", keyPoints: ["Can you explain when to apply this idea?"], visualIdea: "Reveal the answer", estSec: duration / 4 },
          ],
          checkQuestion: { question: "Can you explain when to apply this idea?", answer: "Use the worked example to support your answer." },
        },
      };
      localStorage.setItem(`prompt-plan:${planId}`, JSON.stringify(plan));
      const resolvedVoice = options?.voiceId ?? resolveVoiceOption(options?.language, options?.voiceGender).id;
      const job: LessonMediaJob = {
        id: crypto.randomUUID(), planId, courseId, lessonId, topicPrompt: prompt, objectives: "",
        version: 1, slideDeck: [], slideAssets: [], voiceId: resolvedVoice,
        step: "PROMPT_PLAN", stage: "AWAITING_REVIEW", status: "AWAITING_REVIEW",
        progressPercent: 15, statusMessage: "Outline ready for review.", updatedAt: new Date().toISOString(),
      };
      return options?.review ? saveMockPromptJob(job) : finishMockPromptJob(job, plan);
    }
    const response = await axiosInstance.post<BackendMediaJobResponse>("/v1/lesson-media/jobs/prompt-video", {
      courseId: toNumericMediaId(courseId),
      lessonId: toNumericMediaId(lessonId),
      prompt,
      ...(lessonTitle?.trim() ? { lessonTitle: lessonTitle.trim().slice(0, 200) } : {}),
      ...(lessonSummary?.trim() ? { lessonSummary: lessonSummary.trim().slice(0, 1000) } : {}),
      options,
      ...(useKnowledgeBase ? { useKnowledgeBase: true } : {}),
      ...(knowledgeDocumentIds?.length ? { knowledgeDocumentIds } : {}),
    });
    return settlePromptJob(response.data, onProgress);
  },

  async getPromptPlan(planId: string): Promise<PromptPlan> {
    if (mockPromptVideo()) {
      const plan = localStorage.getItem(`prompt-plan:${planId}`);
      if (!plan) throw new Error("Video plan unavailable.");
      return JSON.parse(plan) as PromptPlan;
    }
    return (await axiosInstance.get<PromptPlan>(`/v1/lesson-media/prompt-plans/${planId}`)).data;
  },

  async sendOutlineFeedback(planId: string, feedback: string, onProgress?: PromptJobProgress) {
    if (mockPromptVideo()) {
      const plan = await lessonMediaApi.getPromptPlan(planId);
      const count = plan.feedbackCount ?? 0;
      if (plan.status !== "AWAITING_REVIEW" || count >= 3 || !plan.outline) throw new Error("This outline cannot receive more feedback.");
      plan.feedbackCount = count + 1;
      plan.outline.hook = feedback;
      localStorage.setItem(`prompt-plan:${planId}`, JSON.stringify(plan));
      return mockPromptJob(planId);
    }
    const response = await axiosInstance.post<BackendMediaJobResponse>(`/v1/lesson-media/prompt-plans/${planId}/feedback`, { feedback });
    return settlePromptJob(response.data, onProgress);
  },

  async proceedPromptPlan(planId: string, onProgress?: PromptJobProgress) {
    if (mockPromptVideo()) {
      const plan = await lessonMediaApi.getPromptPlan(planId);
      if (plan.status !== "AWAITING_REVIEW") throw new Error("This outline is no longer awaiting review.");
      plan.status = "DONE";
      localStorage.setItem(`prompt-plan:${planId}`, JSON.stringify(plan));
      return finishMockPromptJob(mockPromptJob(planId), plan);
    }
    const response = await axiosInstance.post<BackendMediaJobResponse>(`/v1/lesson-media/prompt-plans/${planId}/proceed`);
    return settlePromptJob(response.data, onProgress);
  },

  async regenerateScene(jobId: string, sceneId: string, instruction?: string, onProgress?: PromptJobProgress) {
    if (mockPromptVideo()) {
      const job = Object.values(readJobs()).find(candidate => candidate.id === jobId);
      if (job?.rendererVersion !== "chromium-timeline-v3" || !job.chapters?.some(chapter => chapter.sceneId === sceneId)) {
        throw new Error("This scene cannot be regenerated.");
      }
      const transcript = job.transcript?.map(cue => cue.sceneId === sceneId
        ? { ...cue, text: instruction || `Revised: ${cue.text}` } : cue);
      return saveMockPromptJob({ ...job, id: crypto.randomUUID(), version: job.version + 1, transcript });
    }
    const response = await axiosInstance.post<BackendMediaJobResponse>(`/v1/lesson-media/jobs/${jobId}/regenerate-scene`, { sceneId, instruction });
    return settlePromptJob(response.data, onProgress);
  },

  async fetchSubtitlesObjectUrl(subtitlesUrl: string, signal: AbortSignal): Promise<string> {
    if (!/^\/(?:api\/)?v1\/lesson-media\/videos\/[a-f0-9-]+\/subtitles\.vtt$/i.test(subtitlesUrl)) {
      throw new Error("Invalid subtitle URL.");
    }
    const { data } = await axiosInstance.get<Blob>(subtitlesUrl.replace(/^\/api\//, "/"), { responseType: "blob", signal });
    return URL.createObjectURL(data);
  },

  async composeLectureVideo(params: {
    deckId?: string;
    version?: number;
    courseId: string;
    lessonId: string;
    slides: OnlineSlideItem[];
    voiceId: string;
    topicPrompt?: string;
    objectives?: string;
    onProgress?: (job: LessonMediaJob) => void;
  }): Promise<LessonMediaJob> {
    if (params.slides.length === 0) {
      throw new Error("At least one slide is required before composing a lecture video.");
    }

    if (!shouldUseMockMediaAdapter()) {
      if (!params.deckId || !params.version) throw new Error("Reload the deck before requesting a video job.");
      const res = await axiosInstance.post<BackendMediaJobResponse>("/v1/lesson-media/jobs/compose", {
        courseId: toNumericMediaId(params.courseId), lessonId: toNumericMediaId(params.lessonId),
        deckId: params.deckId, version: params.version, voiceId: params.voiceId,
      });
      params.onProgress?.(mapBackendJob(res.data, params.courseId, params.lessonId));
      const result = await pollJobUntilSettled(res.data.id, params.courseId, params.lessonId, params.onProgress);
      if (result.status === "FAILED") throw new Error(result.errorMessage || "Video composition failed");
      return result;
    }
    const jobs = readJobs();
    const existing = jobs[jobKey(params.courseId, params.lessonId)];
    const version = (existing?.version ?? 0) + 1;

    const normalizedSlides: OnlineSlideItem[] = params.slides.map((slide, idx) => ({
      ...slide,
      order: idx + 1,
      durationSeconds: estimateNarrationSeconds(slide.narrationScript),
    }));

    const slideAssets: SlideAssetStatus[] = normalizedSlides.map((slide) => ({
      slideId: slide.id,
      order: slide.order,
      version,
      imageReady: true,
      overflowCheckPassed: slide.bullets.length <= 6 && slide.title.length <= 120,
      audioDurationSeconds: slide.durationSeconds ?? 30,
      voiceId: params.voiceId,
    }));

    const totalDuration = slideAssets.reduce(
      (sum, item) => sum + item.audioDurationSeconds,
      0,
    );

    const pptx = generatePptxArchive(
      params.topicPrompt ?? existing?.topicPrompt ?? "Lecture Video",
      normalizedSlides,
    );

    const job: LessonMediaJob = {
      id: existing?.id ?? `job-${Date.now().toString(36)}`,
      deckId: existing?.deckId,
      courseId: params.courseId,
      lessonId: params.lessonId,
      topicPrompt: params.topicPrompt ?? existing?.topicPrompt ?? "Lecture Video",
      objectives: params.objectives ?? existing?.objectives ?? "",
      step: "VIDEO_COMPOSE",
      status: "SUCCEEDED",
      progressPercent: 100,
      statusMessage: `Built ${pptx.filename}, synthesized ${params.voiceId} audio, and composed lecture video (v${version}).`,
      voiceId: params.voiceId,
      version,
      slideDeck: normalizedSlides,
      pptxFilename: pptx.filename,
      pptxSizeBytes: pptx.bytes.byteLength,
      slideAssets,
      videoDurationSeconds: totalDuration,
      updatedAt: new Date().toISOString(),
    };

    jobs[jobKey(params.courseId, params.lessonId)] = job;
    writeJobs(jobs);
    return job;
  },

  async regenerateSlides(params: {
    deckId?: string;
    version?: number;
    courseId: string;
    lessonId: string;
    slideIds: string[];
    voiceId: string;
    slides?: OnlineSlideItem[];
    onProgress?: (job: LessonMediaJob) => void;
  }): Promise<LessonMediaJob> {
    if (!shouldUseMockMediaAdapter()) {
      if (!params.deckId || !params.version) throw new Error("Reload the deck before requesting a video job.");
      const selected = new Set(params.slideIds);
      const res = await axiosInstance.post<BackendMediaJobResponse>("/v1/lesson-media/jobs/regenerate", {
        deckId: params.deckId, version: params.version, voiceId: params.voiceId, slideIds: params.slideIds,
        slides: params.slides?.filter(slide => selected.has(slide.id)),
      });
      params.onProgress?.(mapBackendJob(res.data, params.courseId, params.lessonId));
      const result = await pollJobUntilSettled(res.data.id, params.courseId, params.lessonId, params.onProgress);
      if (result.status === "FAILED") throw new Error(result.errorMessage || "Regeneration failed");
      return result;
    }
    const jobs = readJobs();
    const key = jobKey(params.courseId, params.lessonId);
    const existing = jobs[key];
    const sourceSlides = params.slides ?? existing?.slideDeck ?? [];
    if (sourceSlides.length === 0) {
      throw new Error("No slides available to regenerate.");
    }

    const selectedSet = new Set(params.slideIds);
    const nextJobVersion = (existing?.version ?? 1) + 1;

    const existingAssetMap = new Map(
      (existing?.slideAssets ?? []).map((asset) => [asset.slideId, asset]),
    );

    const updatedAssets: SlideAssetStatus[] = sourceSlides.map((slide, idx) => {
      const prevAsset = existingAssetMap.get(slide.id);
      const isTarget = selectedSet.has(slide.id);
      const duration = estimateNarrationSeconds(slide.narrationScript);

      if (!isTarget && prevAsset) {
        return { ...prevAsset, order: idx + 1 };
      }

      return {
        slideId: slide.id,
        order: idx + 1,
        version: isTarget ? (prevAsset?.version ?? 1) + 1 : prevAsset?.version ?? 1,
        imageReady: true,
        overflowCheckPassed: true,
        audioDurationSeconds: duration,
        voiceId: isTarget ? params.voiceId : prevAsset?.voiceId ?? params.voiceId,
      };
    });

    const totalDuration = updatedAssets.reduce(
      (sum, asset) => sum + asset.audioDurationSeconds,
      0,
    );

    const job: LessonMediaJob = {
      id: existing?.id ?? `job-${Date.now().toString(36)}`,
      deckId: existing?.deckId,
      courseId: params.courseId,
      lessonId: params.lessonId,
      topicPrompt: existing?.topicPrompt ?? "Lecture Video",
      objectives: existing?.objectives ?? "",
      step: "REGENERATE_SLIDES",
      status: "SUCCEEDED",
      progressPercent: 100,
      statusMessage: `Regenerated ${params.slideIds.length} selected slide(s) with ${params.voiceId} and recomposed video (v${nextJobVersion}).`,
      voiceId: params.voiceId,
      version: nextJobVersion,
      slideDeck: sourceSlides,
      slideAssets: updatedAssets,
      videoDurationSeconds: totalDuration,
      updatedAt: new Date().toISOString(),
    };

    jobs[key] = job;
    writeJobs(jobs);
    return job;
  },
};

export interface VideoVersion {
  videoId: string; version: number; voiceId: string; durationSeconds: number; active: boolean; createdAt: string;
  snapshot?: {
    title?: string;
    slides: Array<OnlineSlideItem & { durationSeconds: number }>;
    transcript: BackendCue[];
    rendererVersion?: string;
    subtitlesPath?: string;
    chapters?: Chapter[];
  };
}
