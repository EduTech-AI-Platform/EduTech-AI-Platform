import { describe, expect, it } from "vitest";
import type { LessonMediaJob, MediaJobStep } from "../types/lesson-media.types";
import { resolveStudioView, type StudioView } from "./video-studio-view";

const statuses = ["QUEUED", "RUNNING", "AWAITING_REVIEW", "SUCCEEDED", "FAILED"] as const;
const videoSteps: MediaJobStep[] = ["VIDEO_COMPOSE", "REGENERATE_SLIDES", "PROMPT_PLAN", "PROMPT_VIDEO"];
const otherSteps: MediaJobStep[] = ["IMAGE_EXPORT_CHECK", "SLIDE_GENERATION", "TTS_NARRATION"];
const views: StudioView[] = ["PROGRESS", "PROGRESS", "REVIEW", "READY", "FAILED"];

describe("resolveStudioView", () => {
  it.each(videoSteps)("resolves all job states for %s", step => {
    expect(statuses.map(status => resolveStudioView({ step, status } as LessonMediaJob))).toEqual(views);
  });

  it.each(otherSteps)("ignores slide work for %s", step => {
    for (const status of statuses) {
      const job = { step, status } as LessonMediaJob;
      expect(resolveStudioView(job)).toBe("CREATE");
      expect(resolveStudioView(job, { hasVideo: true })).toBe("READY");
    }
  });

  it("honors explicit create, retry, edit and clarify intents without interrupting a running job", () => {
    const job = (status: LessonMediaJob["status"]) => ({ step: "PROMPT_PLAN", status }) as LessonMediaJob;
    expect(resolveStudioView(null)).toBe("CREATE");
    expect(resolveStudioView(null, { starting: true })).toBe("PROGRESS");
    expect(resolveStudioView(null, { hasVideo: true })).toBe("READY");
    expect(resolveStudioView(job("RUNNING"), { create: true })).toBe("PROGRESS");
    expect(resolveStudioView(job("SUCCEEDED"), { create: true, hasVideo: true })).toBe("CREATE");
    expect(resolveStudioView(job("AWAITING_REVIEW"), { create: true })).toBe("REVIEW");
    expect(resolveStudioView(job("AWAITING_REVIEW"), { create: true, editingReview: true })).toBe("CREATE");
    expect(resolveStudioView(job("FAILED"), { clarify: true })).toBe("CREATE");
    expect(resolveStudioView(job("FAILED"), { failed: true, create: true })).toBe("FAILED");
  });
});
