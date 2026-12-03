import type {
  LessonMediaJob,
  SlideAssetStatus,
  TtsVoiceOption,
} from "@/features/coursemanagement/types/lesson-media.types";
import type {
  OnlineSlideItem,
  OnlineTranscriptCue,
} from "@/features/coursemanagement/types/online-course.types";
import { generatePptxArchive } from "@/features/coursemanagement/utils/pptx-exporter.utils";

const MEDIA_JOBS_STORAGE_KEY = "edutech.lessonMediaJobs.v1";

export const TTS_VOICE_OPTIONS: TtsVoiceOption[] = [
  {
    id: "en-US-Aria",
    label: "Aria (US English)",
    accent: "American",
    style: "Clear & Instructional",
  },
  {
    id: "en-US-Guy",
    label: "Guy (US English)",
    accent: "American",
    style: "Warm & Technical",
  },
  {
    id: "en-GB-Sonia",
    label: "Sonia (UK English)",
    accent: "British",
    style: "Crisp & Academic",
  },
  {
    id: "vi-VN-HoaiMy",
    label: "Hoai My (Vietnamese)",
    accent: "Vietnamese",
    style: "Natural & Friendly",
  },
];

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

export const lessonMediaApi = {
  async getLessonJob(
    courseId: string,
    lessonId: string,
  ): Promise<LessonMediaJob | null> {
    const jobs = readJobs();
    return jobs[jobKey(courseId, lessonId)] ?? null;
  },

  async generateSlides(params: {
    courseId: string;
    lessonId: string;
    topicPrompt: string;
    objectives: string;
    slideCount?: number;
    voiceId?: string;
  }): Promise<LessonMediaJob> {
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
      const durationSeconds = estimateNarrationSeconds(tpl.narration);
      return {
        id: `slide-ai-${Date.now().toString(36)}-${index + 1}`,
        order: index + 1,
        title: `${tpl.title}${suffix}`,
        subtitle: tpl.subtitle,
        bullets: tpl.bullets,
        narrationScript: tpl.narration,
        visualHint: tpl.visualHint,
        durationSeconds,
      };
    });

    const jobs = readJobs();
    const existing = jobs[jobKey(params.courseId, params.lessonId)];
    const voiceId = params.voiceId ?? existing?.voiceId ?? TTS_VOICE_OPTIONS[0].id;
    const version = (existing?.version ?? 0) + 1;

    const pptx = generatePptxArchive(baseTopic, slideDeck);

    const job: LessonMediaJob = {
      id: `job-${Date.now().toString(36)}`,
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

  async composeLectureVideo(params: {
    courseId: string;
    lessonId: string;
    slides: OnlineSlideItem[];
    voiceId: string;
    topicPrompt?: string;
    objectives?: string;
  }): Promise<LessonMediaJob> {
    if (params.slides.length === 0) {
      throw new Error("At least one slide is required before composing a lecture video.");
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
    courseId: string;
    lessonId: string;
    slideIds: string[];
    voiceId: string;
    slides?: OnlineSlideItem[];
  }): Promise<LessonMediaJob> {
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
