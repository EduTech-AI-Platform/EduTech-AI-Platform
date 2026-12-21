import { lessonMediaApi } from "@/features/coursemanagement/api/lesson-media.api";
import { onlineCourseApi } from "@/features/coursemanagement/api/online-course.api";
import axiosInstance from "@/shared/api/axios";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { createOnlineCourseAxiosMock } from "./online-course.test-mock";

const mockBackend = createOnlineCourseAxiosMock();

vi.mock("@/shared/api/axios", () => ({
  default: {
    get: vi.fn((url: string, config?: { params?: Record<string, string> }) =>
      mockBackend.get(url, config),
    ),
    post: vi.fn((url: string, body?: unknown) => mockBackend.post(url, body)),
    put: vi.fn((url: string, body?: unknown) => mockBackend.put(url, body)),
    patch: vi.fn((url: string, body?: unknown) => mockBackend.patch(url, body)),
    delete: vi.fn((url: string) => mockBackend.delete(url)),
  },
}));

describe("onlineCourseApi Studio (HTTP adapter) & lessonMediaApi", () => {
  const learner = "trainee@example.com";

  beforeEach(() => {
    localStorage.clear();
    mockBackend.reset();
    vi.clearAllMocks();
  });

  it("creates a Draft course hidden from learners until published", async () => {
    const created = await onlineCourseApi.createCourse({
      title: "Kafka Event Streaming Workshop",
      subtitle: "Event-driven pipelines at scale",
      description: "Build durable Kafka producers and consumers.",
      category: "Backend & Cloud",
      level: "INTERMEDIATE",
      estimatedHours: 8,
      instructorName: "Elena Vance",
      instructorTitle: "Principal Architect",
      thumbnailGradient: "from-blue-600 via-indigo-600 to-sky-500",
      skills: ["Kafka", "Java 21"],
      learningOutcomes: ["Design partitioned topics"],
      published: false,
    });

    expect(axiosInstance.post).toHaveBeenCalledWith(
      "/v1/studio/online-courses",
      expect.objectContaining({ title: "Kafka Event Streaming Workshop", published: false }),
    );
    expect(created.published).toBe(false);

    const learnerCatalogBefore = await onlineCourseApi.getCourses(learner);
    expect(learnerCatalogBefore.some((c) => c.id === created.id)).toBe(false);

    await onlineCourseApi.toggleCoursePublish(created.id, true);
    expect(axiosInstance.patch).toHaveBeenCalledWith(
      `/v1/studio/online-courses/${created.id}/publish`,
      { published: true },
    );

    const learnerCatalogAfter = await onlineCourseApi.getCourses(learner);
    expect(learnerCatalogAfter.some((c) => c.id === created.id)).toBe(true);
  });

  it("adds, reorders via PATCH /reorder, and updates modules and lessons", async () => {
    const created = await onlineCourseApi.createCourse({
      title: "Test Builder Course",
      subtitle: "Builder test",
      description: "Desc",
      category: "DevOps",
      level: "BEGINNER",
      estimatedHours: 3,
      instructorName: "David Patel",
      instructorTitle: "Lead",
      thumbnailGradient: "from-blue-600 via-indigo-600 to-sky-500",
      skills: ["Docker"],
      learningOutcomes: ["Build containers"],
    });

    const withMod1 = await onlineCourseApi.upsertModule(created.id, {
      title: "Module A",
      description: "First",
    });
    const withMod2 = await onlineCourseApi.upsertModule(created.id, {
      title: "Module B",
      description: "Second",
    });
    expect(withMod2.moduleCount).toBe(2);

    const modB = withMod2.modules[1];
    const moved = await onlineCourseApi.moveModule(created.id, modB.id, "UP");
    expect(axiosInstance.patch).toHaveBeenCalledWith(
      `/v1/studio/online-courses/${created.id}/modules/reorder`,
      { orderedIds: [Number(modB.id), Number(withMod1.modules[0].id)] },
    );
    expect(moved.modules[0].title).toBe("Module B");

    const { course: withLesson, lesson } = await onlineCourseApi.upsertLesson(
      created.id,
      withMod1.modules[0].id,
      {
        title: "Container Intro",
        type: "VIDEO",
        durationMinutes: 12,
        summary: "Intro video",
      },
    );
    expect(lesson.title).toBe("Container Intro");
    expect(withLesson.lessonCount).toBe(1);
    expect(withLesson.totalMinutes).toBe(12);
  });

  it("generates AI slides, composes video, and selectively regenerates chosen slides", async () => {
    const generated = await lessonMediaApi.generateSlides({
      courseId: "c1",
      lessonId: "l1",
      topicPrompt: "Zero-Trust Gateway",
      objectives: "Verify JWKS; Enforce RBAC",
      slideCount: 3,
      narrationLanguage: "VI",
      voiceId: "en-US-Aria",
    });

    expect(generated.status).toBe("SUCCEEDED");
    expect(generated.slideDeck).toHaveLength(3);
    expect(generated.voiceId).toBe("vi-VN-Wavenet-A");
    expect(generated.slideDeck[0].narrationScript).toContain("hãy tóm tắt");
    expect(generated.slideAssets.every((a) => a.version === 1)).toBe(true);

    const composed = await lessonMediaApi.composeLectureVideo({
      courseId: "c1",
      lessonId: "l1",
      slides: generated.slideDeck,
      voiceId: "en-US-Guy",
    });
    expect(composed.step).toBe("VIDEO_COMPOSE");
    expect(composed.videoDurationSeconds).toBeGreaterThan(0);

    const targetSlideId = composed.slideDeck[1].id;
    const regenerated = await lessonMediaApi.regenerateSlides({
      courseId: "c1",
      lessonId: "l1",
      slideIds: [targetSlideId],
      voiceId: "en-GB-Sonia",
      slides: composed.slideDeck,
    });

    const asset0 = regenerated.slideAssets.find(
      (a) => a.slideId === composed.slideDeck[0].id,
    );
    const asset1 = regenerated.slideAssets.find((a) => a.slideId === targetSlideId);
    expect(asset0?.version).toBe(2);
    expect(asset0?.voiceId).toBe("en-US-Guy");
    expect(asset1?.version).toBe(3);
    expect(asset1?.voiceId).toBe("en-GB-Sonia");
  });

  it("lists, creates, and deletes studio course categories", async () => {
    vi.mocked(axiosInstance.get).mockResolvedValueOnce({
      data: [{ id: "1", name: "Backend & Cloud" }],
    });
    const list = await onlineCourseApi.getCategories();
    expect(axiosInstance.get).toHaveBeenCalledWith("/v1/studio/online-courses/categories");
    expect(list).toEqual([{ id: "1", name: "Backend & Cloud" }]);

    vi.mocked(axiosInstance.post).mockResolvedValueOnce({
      data: { id: "2", name: "Data Engineering" },
    });
    const created = await onlineCourseApi.createCategory("Data Engineering");
    expect(axiosInstance.post).toHaveBeenCalledWith(
      "/v1/studio/online-courses/categories",
      { name: "Data Engineering" },
    );
    expect(created).toEqual({ id: "2", name: "Data Engineering" });

    vi.mocked(axiosInstance.delete).mockResolvedValueOnce({ data: undefined });
    await onlineCourseApi.deleteCategory("2");
    expect(axiosInstance.delete).toHaveBeenCalledWith(
      "/v1/studio/online-courses/categories/2",
    );
  });
});
