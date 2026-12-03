import {
  DEFAULT_SEED_ENROLLMENTS,
  MOCK_ONLINE_COURSES,
} from "@/features/coursemanagement/data/online-course.mock";
import type {
  CourseUpsertInput,
  LearnerEnrollmentState,
  LessonUpsertInput,
  ModuleUpsertInput,
  OnlineCourse,
  OnlineCourseFilters,
  OnlineCourseWithProgress,
  OnlineLesson,
  OnlineModule,
  StudioCourseSummary,
} from "@/features/coursemanagement/types/online-course.types";

const ENROLLMENT_STORAGE_PREFIX = "edutech.onlineCourses.v1";
const CATALOG_STORAGE_KEY = "edutech.onlineCourses.catalog.v1";

function cloneCourses(courses: OnlineCourse[]): OnlineCourse[] {
  return JSON.parse(JSON.stringify(courses)) as OnlineCourse[];
}

function readCatalogCourses(): OnlineCourse[] {
  if (typeof window === "undefined" || !window.localStorage) {
    return cloneCourses(MOCK_ONLINE_COURSES);
  }

  const raw = window.localStorage.getItem(CATALOG_STORAGE_KEY);
  if (!raw) {
    const seeded = cloneCourses(MOCK_ONLINE_COURSES);
    window.localStorage.setItem(CATALOG_STORAGE_KEY, JSON.stringify(seeded));
    return seeded;
  }

  try {
    const parsed = JSON.parse(raw) as OnlineCourse[];
    return Array.isArray(parsed) ? parsed : cloneCourses(MOCK_ONLINE_COURSES);
  } catch {
    return cloneCourses(MOCK_ONLINE_COURSES);
  }
}

function writeCatalogCourses(courses: OnlineCourse[]): void {
  if (typeof window === "undefined" || !window.localStorage) {
    return;
  }
  window.localStorage.setItem(CATALOG_STORAGE_KEY, JSON.stringify(courses));
}

function getStorageKey(userKey: string): string {
  const normalized = (userKey || "guest").trim().toLowerCase() || "guest";
  return `${ENROLLMENT_STORAGE_PREFIX}:${normalized}`;
}

function readEnrollments(userKey: string): Record<string, LearnerEnrollmentState> {
  if (typeof window === "undefined" || !window.localStorage) {
    return Object.fromEntries(DEFAULT_SEED_ENROLLMENTS.map((item) => [item.courseId, item]));
  }

  const key = getStorageKey(userKey);
  const raw = window.localStorage.getItem(key);

  if (!raw) {
    const seeded = Object.fromEntries(
      DEFAULT_SEED_ENROLLMENTS.map((item) => [
        item.courseId,
        {
          ...item,
          completedLessonIds: [...item.completedLessonIds],
          quizScores: { ...item.quizScores },
        },
      ]),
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

function slugify(value: string): string {
  return value
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "") || "online-course";
}

function makeInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "IN";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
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
  const course = readCatalogCourses().find(
    (item) => item.published && (item.id === courseId || item.slug === courseId),
  );
  if (!course) {
    throw new Error(`Online course not found: ${courseId}`);
  }
  return course;
}

function findStudioCourseIndexOrThrow(courses: OnlineCourse[], courseId: string): number {
  const idx = courses.findIndex(
    (item) => item.id === courseId || item.slug === courseId,
  );
  if (idx < 0) {
    throw new Error(`Studio course not found: ${courseId}`);
  }
  return idx;
}

function toStudioSummary(course: OnlineCourse): StudioCourseSummary {
  const lessons = flattenCourseLessons(course);
  return {
    ...course,
    moduleCount: course.modules.length,
    lessonCount: lessons.length,
    totalMinutes: lessons.reduce((sum, lesson) => sum + lesson.durationMinutes, 0),
  };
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

    return readCatalogCourses()
      .filter((course) => course.published)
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

  // --- Admin / Instructor Studio Methods ---

  async getStudioCourses(): Promise<StudioCourseSummary[]> {
    return readCatalogCourses().map(toStudioSummary);
  },

  async getStudioCourseDetail(courseId: string): Promise<StudioCourseSummary> {
    const courses = readCatalogCourses();
    const idx = findStudioCourseIndexOrThrow(courses, courseId);
    return toStudioSummary(courses[idx]);
  },

  async createCourse(input: CourseUpsertInput): Promise<StudioCourseSummary> {
    const courses = readCatalogCourses();
    const slug = slugify(input.title);
    const id = `course-${slug}-${Date.now().toString(36)}`;

    const created: OnlineCourse = {
      id,
      slug,
      title: input.title.trim(),
      subtitle: input.subtitle.trim(),
      description: input.description.trim(),
      category: input.category.trim() || "Backend & Cloud",
      level: input.level,
      instructor: {
        name: input.instructorName.trim() || "Course Author",
        title: input.instructorTitle.trim() || "Lead Instructor",
        avatarInitials: makeInitials(input.instructorName || "Course Author"),
      },
      rating: 5.0,
      reviewCount: 0,
      enrolledCount: 0,
      estimatedHours: Math.max(1, Number(input.estimatedHours) || 1),
      thumbnailGradient: input.thumbnailGradient || "from-blue-600 via-indigo-600 to-sky-500",
      skills: input.skills.filter(Boolean),
      learningOutcomes: input.learningOutcomes.filter(Boolean),
      published: Boolean(input.published),
      modules: [],
    };

    writeCatalogCourses([created, ...courses]);
    return toStudioSummary(created);
  },

  async updateCourse(
    courseId: string,
    input: Partial<CourseUpsertInput>,
  ): Promise<StudioCourseSummary> {
    const courses = readCatalogCourses();
    const idx = findStudioCourseIndexOrThrow(courses, courseId);
    const current = courses[idx];

    const nextInstructorName =
      input.instructorName !== undefined
        ? input.instructorName.trim() || current.instructor.name
        : current.instructor.name;

    const updated: OnlineCourse = {
      ...current,
      title: input.title !== undefined ? input.title.trim() : current.title,
      subtitle: input.subtitle !== undefined ? input.subtitle.trim() : current.subtitle,
      description:
        input.description !== undefined ? input.description.trim() : current.description,
      category: input.category !== undefined ? input.category.trim() : current.category,
      level: input.level ?? current.level,
      estimatedHours:
        input.estimatedHours !== undefined
          ? Math.max(1, Number(input.estimatedHours) || 1)
          : current.estimatedHours,
      thumbnailGradient: input.thumbnailGradient ?? current.thumbnailGradient,
      skills: input.skills !== undefined ? input.skills.filter(Boolean) : current.skills,
      learningOutcomes:
        input.learningOutcomes !== undefined
          ? input.learningOutcomes.filter(Boolean)
          : current.learningOutcomes,
      published: input.published !== undefined ? input.published : current.published,
      instructor: {
        name: nextInstructorName,
        title:
          input.instructorTitle !== undefined
            ? input.instructorTitle.trim() || current.instructor.title
            : current.instructor.title,
        avatarInitials: makeInitials(nextInstructorName),
      },
    };

    courses[idx] = updated;
    writeCatalogCourses(courses);
    return toStudioSummary(updated);
  },

  async toggleCoursePublish(
    courseId: string,
    published?: boolean,
  ): Promise<StudioCourseSummary> {
    const courses = readCatalogCourses();
    const idx = findStudioCourseIndexOrThrow(courses, courseId);
    const nextPublished = published ?? !courses[idx].published;
    courses[idx] = { ...courses[idx], published: nextPublished };
    writeCatalogCourses(courses);
    return toStudioSummary(courses[idx]);
  },

  async deleteCourse(courseId: string): Promise<void> {
    const courses = readCatalogCourses();
    const next = courses.filter(
      (item) => item.id !== courseId && item.slug !== courseId,
    );
    writeCatalogCourses(next);
  },

  async upsertModule(
    courseId: string,
    input: ModuleUpsertInput,
  ): Promise<StudioCourseSummary> {
    const courses = readCatalogCourses();
    const idx = findStudioCourseIndexOrThrow(courses, courseId);
    const course = courses[idx];

    if (input.id) {
      const modules = course.modules.map((mod) =>
        mod.id === input.id
          ? {
              ...mod,
              title: input.title.trim(),
              description: input.description.trim(),
            }
          : mod,
      );
      courses[idx] = { ...course, modules };
    } else {
      const nextOrder =
        course.modules.reduce((max, item) => Math.max(max, item.order), 0) + 1;
      const createdModule: OnlineModule = {
        id: `mod-${Date.now().toString(36)}-${nextOrder}`,
        courseId: course.id,
        order: nextOrder,
        title: input.title.trim(),
        description: input.description.trim(),
        lessons: [],
      };
      courses[idx] = { ...course, modules: [...course.modules, createdModule] };
    }

    writeCatalogCourses(courses);
    return toStudioSummary(courses[idx]);
  },

  async deleteModule(
    courseId: string,
    moduleId: string,
  ): Promise<StudioCourseSummary> {
    const courses = readCatalogCourses();
    const idx = findStudioCourseIndexOrThrow(courses, courseId);
    const filtered = courses[idx].modules
      .filter((mod) => mod.id !== moduleId)
      .sort((a, b) => a.order - b.order)
      .map((mod, orderIdx) => ({ ...mod, order: orderIdx + 1 }));

    courses[idx] = { ...courses[idx], modules: filtered };
    writeCatalogCourses(courses);
    return toStudioSummary(courses[idx]);
  },

  async moveModule(
    courseId: string,
    moduleId: string,
    direction: "UP" | "DOWN",
  ): Promise<StudioCourseSummary> {
    const courses = readCatalogCourses();
    const idx = findStudioCourseIndexOrThrow(courses, courseId);
    const sorted = [...courses[idx].modules].sort((a, b) => a.order - b.order);
    const pos = sorted.findIndex((mod) => mod.id === moduleId);
    const swapPos = direction === "UP" ? pos - 1 : pos + 1;

    if (pos >= 0 && swapPos >= 0 && swapPos < sorted.length) {
      [sorted[pos], sorted[swapPos]] = [sorted[swapPos], sorted[pos]];
    }

    const renumbered = sorted.map((mod, orderIdx) => ({ ...mod, order: orderIdx + 1 }));
    courses[idx] = { ...courses[idx], modules: renumbered };
    writeCatalogCourses(courses);
    return toStudioSummary(courses[idx]);
  },

  async upsertLesson(
    courseId: string,
    moduleId: string,
    input: LessonUpsertInput,
  ): Promise<{ course: StudioCourseSummary; lesson: OnlineLesson }> {
    const courses = readCatalogCourses();
    const idx = findStudioCourseIndexOrThrow(courses, courseId);
    const course = courses[idx];
    const modIndex = course.modules.findIndex((mod) => mod.id === moduleId);
    if (modIndex < 0) {
      throw new Error(`Module not found: ${moduleId}`);
    }

    const targetModule = course.modules[modIndex];
    let savedLesson: OnlineLesson;

    if (input.id) {
      const existing = targetModule.lessons.find((item) => item.id === input.id);
      savedLesson = {
        ...(existing ?? {
          id: input.id,
          moduleId,
          order: targetModule.lessons.length + 1,
        }),
        ...input,
        id: input.id,
        moduleId,
        title: input.title.trim(),
        summary: input.summary.trim(),
        durationMinutes: Math.max(1, Number(input.durationMinutes) || 5),
      };
      const lessons = targetModule.lessons.map((item) =>
        item.id === input.id ? savedLesson : item,
      );
      course.modules[modIndex] = { ...targetModule, lessons };
    } else {
      const nextOrder =
        targetModule.lessons.reduce((max, item) => Math.max(max, item.order), 0) + 1;
      savedLesson = {
        ...input,
        id: `les-${Date.now().toString(36)}-${nextOrder}`,
        moduleId,
        order: nextOrder,
        title: input.title.trim(),
        summary: input.summary.trim(),
        durationMinutes: Math.max(1, Number(input.durationMinutes) || 5),
      };
      course.modules[modIndex] = {
        ...targetModule,
        lessons: [...targetModule.lessons, savedLesson],
      };
    }

    courses[idx] = { ...course, modules: [...course.modules] };
    writeCatalogCourses(courses);
    return { course: toStudioSummary(courses[idx]), lesson: savedLesson };
  },

  async deleteLesson(
    courseId: string,
    moduleId: string,
    lessonId: string,
  ): Promise<StudioCourseSummary> {
    const courses = readCatalogCourses();
    const idx = findStudioCourseIndexOrThrow(courses, courseId);
    const modules = courses[idx].modules.map((mod) => {
      if (mod.id !== moduleId) return mod;
      const lessons = mod.lessons
        .filter((lesson) => lesson.id !== lessonId)
        .sort((a, b) => a.order - b.order)
        .map((lesson, orderIdx) => ({ ...lesson, order: orderIdx + 1 }));
      return { ...mod, lessons };
    });

    courses[idx] = { ...courses[idx], modules };
    writeCatalogCourses(courses);
    return toStudioSummary(courses[idx]);
  },

  async moveLesson(
    courseId: string,
    moduleId: string,
    lessonId: string,
    direction: "UP" | "DOWN",
  ): Promise<StudioCourseSummary> {
    const courses = readCatalogCourses();
    const idx = findStudioCourseIndexOrThrow(courses, courseId);
    const modules = courses[idx].modules.map((mod) => {
      if (mod.id !== moduleId) return mod;
      const sorted = [...mod.lessons].sort((a, b) => a.order - b.order);
      const pos = sorted.findIndex((lesson) => lesson.id === lessonId);
      const swapPos = direction === "UP" ? pos - 1 : pos + 1;
      if (pos >= 0 && swapPos >= 0 && swapPos < sorted.length) {
        [sorted[pos], sorted[swapPos]] = [sorted[swapPos], sorted[pos]];
      }
      return {
        ...mod,
        lessons: sorted.map((lesson, orderIdx) => ({ ...lesson, order: orderIdx + 1 })),
      };
    });

    courses[idx] = { ...courses[idx], modules };
    writeCatalogCourses(courses);
    return toStudioSummary(courses[idx]);
  },
};
