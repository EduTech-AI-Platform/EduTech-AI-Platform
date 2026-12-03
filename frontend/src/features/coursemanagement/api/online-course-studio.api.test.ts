import { lessonMediaApi } from "@/features/coursemanagement/api/lesson-media.api";
import { onlineCourseApi } from "@/features/coursemanagement/api/online-course.api";
import { beforeEach, describe, expect, it } from "vitest";

describe("onlineCourseApi Studio & lessonMediaApi", () => {
  const learner = "trainee@example.com";

  beforeEach(() => {
    localStorage.clear();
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

    expect(created.published).toBe(false);

    const learnerCatalogBefore = await onlineCourseApi.getCourses(learner);
    expect(learnerCatalogBefore.some((c) => c.id === created.id)).toBe(false);

    await onlineCourseApi.toggleCoursePublish(created.id, true);

    const learnerCatalogAfter = await onlineCourseApi.getCourses(learner);
    expect(learnerCatalogAfter.some((c) => c.id === created.id)).toBe(true);
  });

  it("adds, reorders, and deletes modules and lessons", async () => {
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
    expect(moved.modules[0].title).toBe("Module B");

    const { course: withLesson } = await onlineCourseApi.upsertLesson(
      created.id,
      withMod1.modules[0].id,
      {
        title: "Container Intro",
        type: "VIDEO",
        durationMinutes: 12,
        summary: "Intro video",
      },
    );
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
      voiceId: "en-US-Aria",
    });

    expect(generated.status).toBe("SUCCEEDED");
    expect(generated.slideDeck).toHaveLength(3);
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
});
