import { onlineCourseApi } from "@/features/coursemanagement/api/online-course.api";
import { beforeEach, describe, expect, it } from "vitest";

describe("onlineCourseApi", () => {
  const learner = "trainee@example.com";

  beforeEach(() => {
    localStorage.clear();
  });

  it("seeds initial enrollments and computes course progress", async () => {
    const enrolled = await onlineCourseApi.getEnrolledCourses(learner);
    expect(enrolled.length).toBeGreaterThanOrEqual(2);

    const springCourse = enrolled.find(
      (course) => course.id === "course-spring-microservices",
    );
    expect(springCourse).toBeDefined();
    expect(springCourse?.completedCount).toBe(1);
    expect(springCourse?.totalLessons).toBe(5);
    expect(springCourse?.progressPercent).toBe(20);
  });

  it("allows self-enrolling into an un-enrolled course and persists to localStorage", async () => {
    const before = await onlineCourseApi.getCourseDetail(
      learner,
      "course-react-ts-patterns",
    );
    expect(before.isEnrolled).toBe(false);

    const enrolled = await onlineCourseApi.enrollCourse(
      learner,
      "course-react-ts-patterns",
    );
    expect(enrolled.isEnrolled).toBe(true);
    expect(enrolled.progressPercent).toBe(0);
    expect(enrolled.nextLessonId).toBe("les-rt-1-1");

    const reloaded = await onlineCourseApi.getCourseDetail(
      learner,
      "course-react-ts-patterns",
    );
    expect(reloaded.isEnrolled).toBe(true);
  });

  it("toggles lesson completion and updates progress percentage", async () => {
    const updated = await onlineCourseApi.toggleLessonComplete(
      learner,
      "course-spring-microservices",
      "les-sb-1-2",
      true,
    );

    expect(updated.completedLessonIds).toContain("les-sb-1-2");
    expect(updated.completedCount).toBe(2);
    expect(updated.progressPercent).toBe(40);

    const unchecked = await onlineCourseApi.toggleLessonComplete(
      learner,
      "course-spring-microservices",
      "les-sb-1-2",
      false,
    );
    expect(unchecked.completedCount).toBe(1);
    expect(unchecked.progressPercent).toBe(20);
  });

  it("auto-completes a quiz lesson only when the score meets passingScore", async () => {
    const failedResult = await onlineCourseApi.submitLessonQuiz(
      learner,
      "course-spring-microservices",
      "les-sb-2-2",
      33,
    );
    expect(failedResult.passed).toBe(false);
    expect(failedResult.course.completedLessonIds).not.toContain("les-sb-2-2");

    const passedResult = await onlineCourseApi.submitLessonQuiz(
      learner,
      "course-spring-microservices",
      "les-sb-2-2",
      100,
    );
    expect(passedResult.passed).toBe(true);
    expect(passedResult.course.completedLessonIds).toContain("les-sb-2-2");
    expect(passedResult.course.quizScores["les-sb-2-2"]).toBe(100);
  });
});
