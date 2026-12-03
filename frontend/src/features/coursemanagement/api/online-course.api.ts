import {
  DEFAULT_SEED_ENROLLMENTS,
  MOCK_ONLINE_COURSES,
} from "@/features/coursemanagement/data/online-course.mock";
import type {
  LearnerEnrollmentState,
  OnlineCourse,
  OnlineCourseFilters,
  OnlineCourseWithProgress,
  OnlineLesson,
} from "@/features/coursemanagement/types/online-course.types";

const STORAGE_PREFIX = "edutech.onlineCourses.v1";

function getStorageKey(userKey: string): string {
  const normalized = (userKey || "guest").trim().toLowerCase() || "guest";
  return `${STORAGE_PREFIX}:${normalized}`;
}

function readEnrollments(userKey: string): Record<string, LearnerEnrollmentState> {
  if (typeof window === "undefined" || !window.localStorage) {
    return Object.fromEntries(DEFAULT_SEED_ENROLLMENTS.map((item) => [item.courseId, item]));
  }

  const key = getStorageKey(userKey);
  const raw = window.localStorage.getItem(key);

  if (!raw) {
    const seeded = Object.fromEntries(
      DEFAULT_SEED_ENROLLMENTS.map((item) => [item.courseId, { ...item, completedLessonIds: [...item.completedLessonIds], quizScores: { ...item.quizScores } }]),
    );
    window.localStorage.setItem(key, JSON.stringify(seeded));
    return seeded;
  }

  try {
    const parsed = JSON.parse(raw) as Record<string, LearnerEnrollmentState>;
    return parsed && typeof parsed === "object" ? parsed : {};
  } catch {
    return {};
  }
}

function writeEnrollments(
  userKey: string,
  enrollments: Record<string, LearnerEnrollmentState>,
): void {
  if (typeof window === "undefined" || !window.localStorage) {
    return;
  }
  window.localStorage.setItem(getStorageKey(userKey), JSON.stringify(enrollments));
}

export function flattenCourseLessons(course: OnlineCourse): OnlineLesson[] {
  return [...course.modules]
    .sort((a, b) => a.order - b.order)
    .flatMap((module) => [...module.lessons].sort((a, b) => a.order - b.order));
}

export function enrichCourseWithProgress(
  course: OnlineCourse,
  enrollment?: LearnerEnrollmentState,
): OnlineCourseWithProgress {
  const lessons = flattenCourseLessons(course);
  const totalLessons = lessons.length;
  const lessonIdSet = new Set(lessons.map((lesson) => lesson.id));
  const completedLessonIds = (enrollment?.completedLessonIds ?? []).filter((id) =>
    lessonIdSet.has(id),
  );
  const completedSet = new Set(completedLessonIds);
  const completedCount = completedLessonIds.length;
  const progressPercent =
    totalLessons > 0 ? Math.round((completedCount / totalLessons) * 100) : 0;
  const isEnrolled = Boolean(enrollment);
  const isCompleted = isEnrolled && totalLessons > 0 && completedCount === totalLessons;

  const firstUncompleted = lessons.find((lesson) => !completedSet.has(lesson.id));
  const lastValidLesson = lessons.find((lesson) => lesson.id === enrollment?.lastLessonId);
  const nextLessonId =
    firstUncompleted?.id ?? lastValidLesson?.id ?? lessons[0]?.id;

  return {
    ...course,
    isEnrolled,
    enrolledAt: enrollment?.enrolledAt,
    lastAccessedAt: enrollment?.lastAccessedAt,
    totalLessons,
    completedCount,
    progressPercent,
    isCompleted,
    lastLessonId: lastValidLesson?.id ?? lessons[0]?.id,
    nextLessonId,
    completedLessonIds,
    quizScores: enrollment?.quizScores ?? {},
  };
}

function findPublishedCourseOrThrow(courseId: string): OnlineCourse {
  const course = MOCK_ONLINE_COURSES.find(
    (item) => item.published && (item.id === courseId || item.slug === courseId),
  );
  if (!course) {
    throw new Error(`Online course not found: ${courseId}`);
  }
  return course;
}

export const onlineCourseApi = {
  async getCourses(
    userKey: string,
    filters?: OnlineCourseFilters,
  ): Promise<OnlineCourseWithProgress[]> {
    const enrollments = readEnrollments(userKey);
    const search = filters?.search?.trim().toLowerCase() ?? "";
    const category = filters?.category && filters.category !== "ALL" ? filters.category : null;
    const level = filters?.level && filters.level !== "ALL" ? filters.level : null;
    const enrollmentStatus = filters?.enrollmentStatus ?? "ALL";

    return MOCK_ONLINE_COURSES.filter((course) => course.published)
      .map((course) => enrichCourseWithProgress(course, enrollments[course.id]))
      .filter((course) => {
        if (category && course.category !== category) return false;
        if (level && course.level !== level) return false;
        if (enrollmentStatus === "ENROLLED" && !course.isEnrolled) return false;
        if (enrollmentStatus === "NOT_ENROLLED" && course.isEnrolled) return false;
        if (search) {
          const haystack = [
            course.title,
            course.subtitle,
            course.category,
            course.instructor.name,
            ...course.skills,
          ]
            .join(" ")
            .toLowerCase();
          if (!haystack.includes(search)) return false;
        }
        return true;
      });
  },

  async getEnrolledCourses(userKey: string): Promise<OnlineCourseWithProgress[]> {
    const courses = await this.getCourses(userKey, { enrollmentStatus: "ENROLLED" });
    return [...courses].sort((a, b) => {
      const timeA = a.lastAccessedAt ? Date.parse(a.lastAccessedAt) : 0;
      const timeB = b.lastAccessedAt ? Date.parse(b.lastAccessedAt) : 0;
      return timeB - timeA;
    });
  },

  async getCourseDetail(
    userKey: string,
    courseId: string,
  ): Promise<OnlineCourseWithProgress> {
    const course = findPublishedCourseOrThrow(courseId);
    const enrollments = readEnrollments(userKey);
    return enrichCourseWithProgress(course, enrollments[course.id]);
  },

  async enrollCourse(
    userKey: string,
    courseId: string,
  ): Promise<OnlineCourseWithProgress> {
    const course = findPublishedCourseOrThrow(courseId);
    const enrollments = readEnrollments(userKey);

    if (!enrollments[course.id]) {
      const now = new Date().toISOString();
      const firstLesson = flattenCourseLessons(course)[0];
      enrollments[course.id] = {
        courseId: course.id,
        enrolledAt: now,
        lastAccessedAt: now,
        lastLessonId: firstLesson?.id,
        completedLessonIds: [],
        quizScores: {},
      };
      writeEnrollments(userKey, enrollments);
    }

    return enrichCourseWithProgress(course, enrollments[course.id]);
  },

  async setActiveLesson(
    userKey: string,
    courseId: string,
    lessonId: string,
  ): Promise<OnlineCourseWithProgress> {
    const course = findPublishedCourseOrThrow(courseId);
    const enrollments = readEnrollments(userKey);
    const now = new Date().toISOString();

    if (!enrollments[course.id]) {
      enrollments[course.id] = {
        courseId: course.id,
        enrolledAt: now,
        lastAccessedAt: now,
        lastLessonId: lessonId,
        completedLessonIds: [],
        quizScores: {},
      };
    } else {
      enrollments[course.id] = {
        ...enrollments[course.id],
        lastAccessedAt: now,
        lastLessonId: lessonId,
      };
    }

    writeEnrollments(userKey, enrollments);
    return enrichCourseWithProgress(course, enrollments[course.id]);
  },

  async toggleLessonComplete(
    userKey: string,
    courseId: string,
    lessonId: string,
    completed?: boolean,
  ): Promise<OnlineCourseWithProgress> {
    const course = findPublishedCourseOrThrow(courseId);
    const enrollments = readEnrollments(userKey);
    const now = new Date().toISOString();

    const current = enrollments[course.id] ?? {
      courseId: course.id,
      enrolledAt: now,
      lastAccessedAt: now,
      lastLessonId: lessonId,
      completedLessonIds: [],
      quizScores: {},
    };

    const existing = new Set(current.completedLessonIds);
    const shouldComplete = completed ?? !existing.has(lessonId);

    if (shouldComplete) {
      existing.add(lessonId);
    } else {
      existing.delete(lessonId);
    }

    enrollments[course.id] = {
      ...current,
      lastAccessedAt: now,
      lastLessonId: lessonId,
      completedLessonIds: [...existing],
    };

    writeEnrollments(userKey, enrollments);
    return enrichCourseWithProgress(course, enrollments[course.id]);
  },

  async submitLessonQuiz(
    userKey: string,
    courseId: string,
    lessonId: string,
    scorePercent: number,
  ): Promise<{ course: OnlineCourseWithProgress; passed: boolean }> {
    const course = findPublishedCourseOrThrow(courseId);
    const lesson = flattenCourseLessons(course).find((item) => item.id === lessonId);
    const passingScore = lesson?.quizMeta?.passingScore ?? 60;
    const passed = scorePercent >= passingScore;

    const enrollments = readEnrollments(userKey);
    const now = new Date().toISOString();
    const current = enrollments[course.id] ?? {
      courseId: course.id,
      enrolledAt: now,
      lastAccessedAt: now,
      lastLessonId: lessonId,
      completedLessonIds: [],
      quizScores: {},
    };

    const previousBest = current.quizScores[lessonId] ?? 0;
    const completedSet = new Set(current.completedLessonIds);
    if (passed) {
      completedSet.add(lessonId);
    }

    enrollments[course.id] = {
      ...current,
      lastAccessedAt: now,
      lastLessonId: lessonId,
      completedLessonIds: [...completedSet],
      quizScores: {
        ...current.quizScores,
        [lessonId]: Math.max(previousBest, scorePercent),
      },
    };

    writeEnrollments(userKey, enrollments);
    return {
      course: enrichCourseWithProgress(course, enrollments[course.id]),
      passed,
    };
  },
};
