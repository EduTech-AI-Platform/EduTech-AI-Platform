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

describe("onlineCourseApi (HTTP adapter)", () => {
  const learner = "trainee@example.com";

  beforeEach(() => {
    mockBackend.reset();
    vi.clearAllMocks();
  });

  it("fetches enrolled courses via GET /v1/online-courses/enrolled", async () => {
    const enrolled = await onlineCourseApi.getEnrolledCourses(learner);

    expect(axiosInstance.get).toHaveBeenCalledWith("/v1/online-courses/enrolled");
    expect(enrolled.length).toBeGreaterThanOrEqual(2);

    const springCourse = enrolled.find(
      (course) => course.id === "course-spring-microservices",
    );
    expect(springCourse).toBeDefined();
    expect(springCourse?.completedCount).toBe(1);
    expect(springCourse?.totalLessons).toBe(5);
    expect(springCourse?.progressPercent).toBe(20);
  });

  it("passes non-ALL filters to GET /v1/online-courses", async () => {
    await onlineCourseApi.getCourses(learner, {
      search: "React",
      category: "ALL",
      level: "BEGINNER",
      enrollmentStatus: "NOT_ENROLLED",
    });

    expect(axiosInstance.get).toHaveBeenCalledWith("/v1/online-courses", {
      params: {
        search: "React",
        level: "BEGINNER",
        enrollmentStatus: "NOT_ENROLLED",
      },
    });
  });

  it("enrolls into a course via POST /v1/online-courses/{courseId}/enroll", async () => {
    const before = await onlineCourseApi.getCourseDetail(
      learner,
      "course-react-ts-patterns",
    );
    expect(before.isEnrolled).toBe(false);

    const enrolled = await onlineCourseApi.enrollCourse(
      learner,
      "course-react-ts-patterns",
    );
    expect(axiosInstance.post).toHaveBeenCalledWith(
      "/v1/online-courses/course-react-ts-patterns/enroll",
    );
    expect(enrolled.isEnrolled).toBe(true);
    expect(enrolled.progressPercent).toBe(0);
    expect(enrolled.nextLessonId).toBe("les-rt-1-1");
  });

  it("toggles lesson completion via PUT /v1/online-courses/{courseId}/lessons/{lessonId}/progress", async () => {
    const updated = await onlineCourseApi.toggleLessonComplete(
      learner,
      "course-spring-microservices",
      "les-sb-1-2",
      true,
    );

    expect(axiosInstance.put).toHaveBeenCalledWith(
      "/v1/online-courses/course-spring-microservices/lessons/les-sb-1-2/progress",
      { completed: true },
    );
    expect(updated.completedLessonIds).toContain("les-sb-1-2");
    expect(updated.completedCount).toBe(2);
    expect(updated.progressPercent).toBe(40);
  });

  it("submits quiz score via POST /v1/online-courses/{courseId}/lessons/{lessonId}/quiz-submit", async () => {
    const result = await onlineCourseApi.submitLessonQuiz(
      learner,
      "course-spring-microservices",
      "les-sb-2-2",
      85,
    );

    expect(axiosInstance.post).toHaveBeenCalledWith(
      "/v1/online-courses/course-spring-microservices/lessons/les-sb-2-2/quiz-submit",
      { scorePercent: 85 },
    );
    expect(result.passed).toBe(true);
    expect(result.course.completedLessonIds).toContain("les-sb-2-2");
    expect(result.course.quizScores["les-sb-2-2"]).toBe(85);
  });
});
