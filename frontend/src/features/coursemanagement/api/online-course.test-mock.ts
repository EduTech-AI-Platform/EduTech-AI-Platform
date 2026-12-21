import {
  DEFAULT_SEED_ENROLLMENTS,
  MOCK_ONLINE_COURSES,
} from "@/features/coursemanagement/data/online-course.mock";
import {
  enrichCourseWithProgress,
  flattenCourseLessons,
} from "@/features/coursemanagement/api/online-course.api";
import type {
  CourseUpsertInput,
  LearnerEnrollmentState,
  LessonUpsertInput,
  ModuleUpsertInput,
  OnlineCourse,
  OnlineLesson,
  OnlineModule,
  StudioCourseSummary,
} from "@/features/coursemanagement/types/online-course.types";

function clone<T>(value: T): T {
  return JSON.parse(JSON.stringify(value)) as T;
}

function toStudioSummary(course: OnlineCourse): StudioCourseSummary {
  const lessons = flattenCourseLessons(course);
  return {
    ...course,
    moduleCount: course.modules.length,
    lessonCount: lessons.length,
    totalMinutes: lessons.reduce((sum, l) => sum + l.durationMinutes, 0),
  };
}

/**
 * In-memory axios mock matching course-service `/v1/online-courses/**`
 * and `/v1/studio/online-courses/**` contracts for Vitest UI flow tests.
 */
export function createOnlineCourseAxiosMock() {
  let courses: OnlineCourse[] = [];
  let enrollments: Record<string, LearnerEnrollmentState> = {};
  let nextId = 1000;

  const reset = () => {
    courses = clone(MOCK_ONLINE_COURSES);
    enrollments = Object.fromEntries(
      clone(DEFAULT_SEED_ENROLLMENTS).map((e) => [e.courseId, e]),
    );
    nextId = 1000;
  };
  reset();

  const findCourse = (key: string, publishedOnly = false) => {
    const decoded = decodeURIComponent(key);
    const found = courses.find(
      (c) => (!publishedOnly || c.published) && (c.id === decoded || c.slug === decoded),
    );
    if (!found) throw new Error(`Course not found: ${decoded}`);
    return found;
  };

  return {
    reset,
    get: async (url: string, config?: { params?: Record<string, string> }) => {
      if (url === "/v1/online-courses") {
        const p = config?.params ?? {};
        const list = courses
          .filter((c) => c.published)
          .map((c) => enrichCourseWithProgress(c, enrollments[c.id]))
          .filter((c) => {
            if (p.category && c.category !== p.category) return false;
            if (p.level && c.level !== p.level) return false;
            if (p.enrollmentStatus === "ENROLLED" && !c.isEnrolled) return false;
            if (p.enrollmentStatus === "NOT_ENROLLED" && c.isEnrolled) return false;
            if (p.search) {
              const hay = [c.title, c.subtitle, c.category, c.instructor.name, ...c.skills]
                .join(" ")
                .toLowerCase();
              if (!hay.includes(p.search.toLowerCase())) return false;
            }
            return true;
          });
        return { data: clone(list) };
      }

      if (url === "/v1/online-courses/enrolled") {
        const list = courses
          .filter((c) => c.published && enrollments[c.id])
          .map((c) => enrichCourseWithProgress(c, enrollments[c.id]));
        return { data: clone(list) };
      }

      const learnerDetail = url.match(/^\/v1\/online-courses\/([^/]+)$/);
      if (learnerDetail) {
        const c = findCourse(learnerDetail[1], true);
        return { data: clone(enrichCourseWithProgress(c, enrollments[c.id])) };
      }

      if (url === "/v1/studio/online-courses") {
        return { data: clone(courses.map(toStudioSummary)) };
      }

      const studioVersions = url.match(/^\/v1\/studio\/online-courses\/([^/]+)\/versions$/);
      if (studioVersions) {
        const current = findCourse(studioVersions[1]);
        const sameFamily = current.courseCode
          ? courses.filter((c) => c.courseCode === current.courseCode)
          : [current];
        return { data: clone(sameFamily.map(toStudioSummary)) };
      }

      const studioDetail = url.match(/^\/v1\/studio\/online-courses\/([^/]+)$/);
      if (studioDetail) {
        return { data: clone(toStudioSummary(findCourse(studioDetail[1]))) };
      }

      const lessonComments = url.match(/^\/v1\/online-courses\/([^/]+)\/lessons\/([^/]+)\/comments$/);
      if (lessonComments) {
        return { data: { totalCount: 0, comments: [] } };
      }

      const lessonNotes = url.match(/^\/v1\/online-courses\/([^/]+)\/lessons\/([^/]+)\/notes$/);
      if (lessonNotes) {
        return { data: [] };
      }

      throw new Error(`Unhandled mock GET ${url}`);
    },

    post: async (url: string, body?: unknown) => {
      const enrollMatch = url.match(/^\/v1\/online-courses\/([^/]+)\/enroll$/);
      if (enrollMatch) {
        const c = findCourse(enrollMatch[1], true);
        if (!enrollments[c.id]) {
          const now = new Date().toISOString();
          enrollments[c.id] = {
            courseId: c.id,
            enrolledAt: now,
            lastAccessedAt: now,
            lastLessonId: flattenCourseLessons(c)[0]?.id,
            completedLessonIds: [],
            quizScores: {},
          };
          c.enrolledCount += 1;
        }
        return { data: clone(enrichCourseWithProgress(c, enrollments[c.id])) };
      }

      const quizMatch = url.match(/^\/v1\/online-courses\/([^/]+)\/lessons\/([^/]+)\/quiz-submit$/);
      if (quizMatch) {
        const c = findCourse(quizMatch[1], true);
        const lessonId = decodeURIComponent(quizMatch[2]);
        const { scorePercent } = body as { scorePercent: number };
        const lesson = flattenCourseLessons(c).find((l) => l.id === lessonId);
        const passed = scorePercent >= (lesson?.quizMeta?.passingScore ?? 60);
        const now = new Date().toISOString();
        const current = enrollments[c.id] ?? {
          courseId: c.id,
          enrolledAt: now,
          lastAccessedAt: now,
          lastLessonId: lessonId,
          completedLessonIds: [],
          quizScores: {},
        };
        const completed = new Set(current.completedLessonIds);
        if (passed) completed.add(lessonId);
        enrollments[c.id] = {
          ...current,
          lastAccessedAt: now,
          lastLessonId: lessonId,
          completedLessonIds: [...completed],
          quizScores: {
            ...current.quizScores,
            [lessonId]: Math.max(current.quizScores[lessonId] ?? 0, scorePercent),
          },
        };
        return { data: clone({ course: enrichCourseWithProgress(c, enrollments[c.id]), passed }) };
      }

      if (url === "/v1/studio/online-courses") {
        const input = body as CourseUpsertInput;
        const id = String(++nextId);
        const created: OnlineCourse = {
          id,
          slug: `${input.title.toLowerCase().replace(/[^a-z0-9]+/g, "-")}-${id}`,
          title: input.title,
          subtitle: input.subtitle ?? "",
          description: input.description ?? "",
          category: input.category || "Backend & Cloud",
          level: input.level,
          instructor: {
            name: input.instructorName || "Course Author",
            title: input.instructorTitle || "Lead Instructor",
            avatarInitials: "CA",
          },
          rating: 5.0,
          reviewCount: 0,
          enrolledCount: 0,
          estimatedHours: input.estimatedHours || 1,
          thumbnailGradient: input.thumbnailGradient || "from-blue-600 via-indigo-600 to-sky-500",
          skills: input.skills ?? [],
          learningOutcomes: input.learningOutcomes ?? [],
          published: Boolean(input.published),
          modules: [],
        };
        courses = [created, ...courses];
        return { data: clone(toStudioSummary(created)) };
      }

      const modMatch = url.match(/^\/v1\/studio\/online-courses\/([^/]+)\/modules$/);
      if (modMatch) {
        const c = findCourse(modMatch[1]);
        const input = body as ModuleUpsertInput;
        const mod: OnlineModule = {
          id: String(++nextId),
          courseId: c.id,
          order: c.modules.length + 1,
          title: input.title,
          description: input.description ?? "",
          lessons: [],
        };
        c.modules.push(mod);
        return { data: clone(toStudioSummary(c)) };
      }

      const lesMatch = url.match(/^\/v1\/studio\/online-courses\/([^/]+)\/modules\/([^/]+)\/lessons$/);
      if (lesMatch) {
        const c = findCourse(lesMatch[1]);
        const modId = decodeURIComponent(lesMatch[2]);
        const mod = c.modules.find((m) => m.id === modId);
        if (!mod) throw new Error(`Module not found: ${modId}`);
        const input = body as LessonUpsertInput;
        const lesson: OnlineLesson = {
          ...input,
          id: String(++nextId),
          moduleId: mod.id,
          order: mod.lessons.length + 1,
        };
        mod.lessons.push(lesson);
        return { data: clone(lesson) };
      }

      throw new Error(`Unhandled mock POST ${url}`);
    },

    put: async (url: string, body?: unknown) => {
      const activeMatch = url.match(/^\/v1\/online-courses\/([^/]+)\/lessons\/([^/]+)\/active$/);
      if (activeMatch) {
        const c = findCourse(activeMatch[1], true);
        const lessonId = decodeURIComponent(activeMatch[2]);
        const now = new Date().toISOString();
        const cur = enrollments[c.id] ?? {
          courseId: c.id,
          enrolledAt: now,
          lastAccessedAt: now,
          completedLessonIds: [],
          quizScores: {},
        };
        enrollments[c.id] = { ...cur, lastAccessedAt: now, lastLessonId: lessonId };
        return { data: clone(enrichCourseWithProgress(c, enrollments[c.id])) };
      }

      const progMatch = url.match(/^\/v1\/online-courses\/([^/]+)\/lessons\/([^/]+)\/progress$/);
      if (progMatch) {
        const c = findCourse(progMatch[1], true);
        const lessonId = decodeURIComponent(progMatch[2]);
        const { completed } = (body ?? {}) as { completed?: boolean };
        const now = new Date().toISOString();
        const cur = enrollments[c.id] ?? {
          courseId: c.id,
          enrolledAt: now,
          lastAccessedAt: now,
          lastLessonId: lessonId,
          completedLessonIds: [],
          quizScores: {},
        };
        const set = new Set(cur.completedLessonIds);
        const shouldComplete = completed ?? !set.has(lessonId);
        if (shouldComplete) set.add(lessonId);
        else set.delete(lessonId);
        enrollments[c.id] = {
          ...cur,
          lastAccessedAt: now,
          lastLessonId: lessonId,
          completedLessonIds: [...set],
        };
        return { data: clone(enrichCourseWithProgress(c, enrollments[c.id])) };
      }

      const updateLesMatch = url.match(
        /^\/v1\/studio\/online-courses\/([^/]+)\/modules\/([^/]+)\/lessons\/([^/]+)$/,
      );
      if (updateLesMatch) {
        const c = findCourse(updateLesMatch[1]);
        const mod = c.modules.find((m) => m.id === decodeURIComponent(updateLesMatch[2]));
        if (!mod) throw new Error("Module not found");
        const lesId = decodeURIComponent(updateLesMatch[3]);
        const idx = mod.lessons.findIndex((l) => l.id === lesId);
        if (idx < 0) throw new Error("Lesson not found");
        mod.lessons[idx] = { ...mod.lessons[idx], ...(body as LessonUpsertInput), id: lesId };
        return { data: clone(mod.lessons[idx]) };
      }

      const updateModMatch = url.match(/^\/v1\/studio\/online-courses\/([^/]+)\/modules\/([^/]+)$/);
      if (updateModMatch) {
        const c = findCourse(updateModMatch[1]);
        const mod = c.modules.find((m) => m.id === decodeURIComponent(updateModMatch[2]));
        if (!mod) throw new Error("Module not found");
        const input = body as ModuleUpsertInput;
        mod.title = input.title;
        mod.description = input.description ?? "";
        return { data: clone(toStudioSummary(c)) };
      }

      const updateCourseMatch = url.match(/^\/v1\/studio\/online-courses\/([^/]+)$/);
      if (updateCourseMatch) {
        const c = findCourse(updateCourseMatch[1]);
        const input = body as CourseUpsertInput;
        c.title = input.title;
        c.subtitle = input.subtitle ?? c.subtitle;
        c.description = input.description ?? c.description;
        c.category = input.category ?? c.category;
        c.level = input.level ?? c.level;
        if (input.published !== undefined) c.published = input.published;
        return { data: clone(toStudioSummary(c)) };
      }

      throw new Error(`Unhandled mock PUT ${url}`);
    },

    patch: async (url: string, body?: unknown) => {
      const pubMatch = url.match(/^\/v1\/studio\/online-courses\/([^/]+)\/publish$/);
      if (pubMatch) {
        const c = findCourse(pubMatch[1]);
        const { published } = (body ?? {}) as { published?: boolean };
        c.published = published ?? !c.published;
        return { data: clone(toStudioSummary(c)) };
      }

      const reorderModMatch = url.match(/^\/v1\/studio\/online-courses\/([^/]+)\/modules\/reorder$/);
      if (reorderModMatch) {
        const c = findCourse(reorderModMatch[1]);
        const { orderedIds } = body as { orderedIds: number[] };
        const byId = new Map(c.modules.map((m) => [String(m.id), m]));
        c.modules = orderedIds
          .map((id, i) => {
            const m = byId.get(String(id));
            return m ? { ...m, order: i + 1 } : null;
          })
          .filter((m): m is OnlineModule => Boolean(m));
        return { data: clone(toStudioSummary(c)) };
      }

      const reorderLesMatch = url.match(
        /^\/v1\/studio\/online-courses\/([^/]+)\/modules\/([^/]+)\/lessons\/reorder$/,
      );
      if (reorderLesMatch) {
        const c = findCourse(reorderLesMatch[1]);
        const mod = c.modules.find((m) => m.id === decodeURIComponent(reorderLesMatch[2]));
        if (!mod) throw new Error("Module not found");
        const { orderedIds } = body as { orderedIds: number[] };
        const byId = new Map(mod.lessons.map((l) => [String(l.id), l]));
        mod.lessons = orderedIds
          .map((id, i) => {
            const l = byId.get(String(id));
            return l ? { ...l, order: i + 1 } : null;
          })
          .filter((l): l is OnlineLesson => Boolean(l));
        return { data: clone(toStudioSummary(c)) };
      }

      throw new Error(`Unhandled mock PATCH ${url}`);
    },

    delete: async (url: string) => {
      const delLesMatch = url.match(
        /^\/v1\/studio\/online-courses\/([^/]+)\/modules\/([^/]+)\/lessons\/([^/]+)$/,
      );
      if (delLesMatch) {
        const c = findCourse(delLesMatch[1]);
        const mod = c.modules.find((m) => m.id === decodeURIComponent(delLesMatch[2]));
        if (mod) {
          mod.lessons = mod.lessons
            .filter((l) => l.id !== decodeURIComponent(delLesMatch[3]))
            .map((l, i) => ({ ...l, order: i + 1 }));
        }
        return { data: clone(toStudioSummary(c)) };
      }

      const delModMatch = url.match(/^\/v1\/studio\/online-courses\/([^/]+)\/modules\/([^/]+)$/);
      if (delModMatch) {
        const c = findCourse(delModMatch[1]);
        c.modules = c.modules
          .filter((m) => m.id !== decodeURIComponent(delModMatch[2]))
          .map((m, i) => ({ ...m, order: i + 1 }));
        return { data: clone(toStudioSummary(c)) };
      }

      const delCourseMatch = url.match(/^\/v1\/studio\/online-courses\/([^/]+)$/);
      if (delCourseMatch) {
        const key = decodeURIComponent(delCourseMatch[1]);
        courses = courses.filter((c) => c.id !== key && c.slug !== key);
        return { data: undefined };
      }

      throw new Error(`Unhandled mock DELETE ${url}`);
    },
  };
}
