import axiosInstance from "@/shared/api/axios";
import type {
  CourseCategory,
  CourseCheckoutResponse,
  CourseUpsertInput,
  LearnerEnrollmentState,
  LessonUpsertInput,
  ModuleUpsertInput,
  OnlineCourse,
  OnlineCourseFilters,
  OnlineCourseWithProgress,
  OnlineLesson,
  StudioCourseSummary,
} from "@/features/coursemanagement/types/online-course.types";

const LEARNER_BASE = "/v1/online-courses";
const STUDIO_BASE = "/v1/studio/online-courses";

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

function buildFilterParams(filters?: OnlineCourseFilters): Record<string, string> | undefined {
  if (!filters) return undefined;
  const params: Record<string, string> = {};
  if (filters.search?.trim()) params.search = filters.search.trim();
  if (filters.category && filters.category !== "ALL") params.category = filters.category;
  if (filters.level && filters.level !== "ALL") params.level = filters.level;
  if (filters.enrollmentStatus && filters.enrollmentStatus !== "ALL") {
    params.enrollmentStatus = filters.enrollmentStatus;
  }
  return Object.keys(params).length > 0 ? params : undefined;
}

function normalizeCoursePayload(input: CourseUpsertInput): CourseUpsertInput {
  return {
    title: input.title.trim(),
    subtitle: input.subtitle?.trim() ?? "",
    description: input.description?.trim() ?? "",
    category: input.category?.trim() || "Backend & Cloud",
    level: input.level,
    estimatedHours: Math.max(1, Number(input.estimatedHours) || 1),
    price: Math.max(0, Number(input.price) || 0),
    currency: input.currency?.trim() || "VND",
    instructorName: input.instructorName?.trim() || "Course Author",
    instructorTitle: input.instructorTitle?.trim() || "Lead Instructor",
    thumbnailGradient: input.thumbnailGradient || "from-blue-600 via-indigo-600 to-sky-500",
    skills: (input.skills ?? []).filter(Boolean),
    learningOutcomes: (input.learningOutcomes ?? []).filter(Boolean),
    published: input.published,
  };
}

function normalizeLessonPayload(input: LessonUpsertInput): Omit<LessonUpsertInput, "id"> {
  const rest = { ...input };
  delete rest.id;
  return {
    ...rest,
    title: input.title.trim(),
    summary: input.summary?.trim() ?? "",
    durationMinutes: Math.max(1, Number(input.durationMinutes) || 5),
  };
}

export function extractOnlineCourseApiError(error: unknown, fallback: string): string {
  if (error && typeof error === "object") {
    const maybeAxios = error as {
      response?: { data?: { message?: string; error?: string } };
      message?: string;
    };
    const msg = maybeAxios.response?.data?.message || maybeAxios.response?.data?.error;
    if (msg && msg.trim()) return msg.trim();
    if (maybeAxios.message && maybeAxios.message.trim()) return maybeAxios.message.trim();
  }
  return fallback;
}

export const onlineCourseApi = {
  // --- Learner Methods (/api/v1/online-courses/**) ---

  async getCourses(
    _userKey: string,
    filters?: OnlineCourseFilters,
  ): Promise<OnlineCourseWithProgress[]> {
    const { data } = await axiosInstance.get<OnlineCourseWithProgress[]>(LEARNER_BASE, {
      params: buildFilterParams(filters),
    });
    return data ?? [];
  },

  async getEnrolledCourses(_userKey: string): Promise<OnlineCourseWithProgress[]> {
    void _userKey;
    const { data } = await axiosInstance.get<OnlineCourseWithProgress[]>(
      `${LEARNER_BASE}/enrolled`,
    );
    return data ?? [];
  },

  async getCourseDetail(
    _userKey: string,
    courseId: string,
  ): Promise<OnlineCourseWithProgress> {
    const { data } = await axiosInstance.get<OnlineCourseWithProgress>(
      `${LEARNER_BASE}/${encodeURIComponent(courseId)}`,
    );
    return data;
  },

  async enrollCourse(
    _userKey: string,
    courseId: string,
  ): Promise<OnlineCourseWithProgress> {
    const { data } = await axiosInstance.post<OnlineCourseWithProgress>(
      `${LEARNER_BASE}/${encodeURIComponent(courseId)}/enroll`,
    );
    return data;
  },

  async createCourseCheckout(courseId: string): Promise<CourseCheckoutResponse> {
    const { data } = await axiosInstance.post<CourseCheckoutResponse>(
      `${LEARNER_BASE}/${encodeURIComponent(courseId)}/checkout`,
    );
    return data;
  },

  async setActiveLesson(
    _userKey: string,
    courseId: string,
    lessonId: string,
  ): Promise<OnlineCourseWithProgress> {
    const { data } = await axiosInstance.put<OnlineCourseWithProgress>(
      `${LEARNER_BASE}/${encodeURIComponent(courseId)}/lessons/${encodeURIComponent(lessonId)}/active`,
    );
    return data;
  },

  async toggleLessonComplete(
    _userKey: string,
    courseId: string,
    lessonId: string,
    completed?: boolean,
  ): Promise<OnlineCourseWithProgress> {
    const { data } = await axiosInstance.put<OnlineCourseWithProgress>(
      `${LEARNER_BASE}/${encodeURIComponent(courseId)}/lessons/${encodeURIComponent(lessonId)}/progress`,
      completed === undefined ? {} : { completed },
    );
    return data;
  },

  async submitLessonQuiz(
    _userKey: string,
    courseId: string,
    lessonId: string,
    scorePercent: number,
  ): Promise<{ course: OnlineCourseWithProgress; passed: boolean }> {
    const { data } = await axiosInstance.post<{
      course: OnlineCourseWithProgress;
      passed: boolean;
    }>(
      `${LEARNER_BASE}/${encodeURIComponent(courseId)}/lessons/${encodeURIComponent(lessonId)}/quiz-submit`,
      { scorePercent },
    );
    return data;
  },

  // --- Admin / Instructor Studio Methods (/api/v1/studio/online-courses/**) ---

  async getStudioCourses(): Promise<StudioCourseSummary[]> {
    const { data } = await axiosInstance.get<StudioCourseSummary[]>(STUDIO_BASE);
    return data ?? [];
  },

  async getStudioCourseDetail(courseId: string): Promise<StudioCourseSummary> {
    const { data } = await axiosInstance.get<StudioCourseSummary>(
      `${STUDIO_BASE}/${encodeURIComponent(courseId)}`,
    );
    return data;
  },

  async createCourse(input: CourseUpsertInput): Promise<StudioCourseSummary> {
    const { data } = await axiosInstance.post<StudioCourseSummary>(
      STUDIO_BASE,
      normalizeCoursePayload(input),
    );
    return data;
  },

  async updateCourse(
    courseId: string,
    input: Partial<CourseUpsertInput>,
  ): Promise<StudioCourseSummary> {
    let payload: CourseUpsertInput;

    if (input.title !== undefined && input.level !== undefined) {
      payload = normalizeCoursePayload({
        title: input.title,
        subtitle: input.subtitle ?? "",
        description: input.description ?? "",
        category: input.category ?? "Backend & Cloud",
        level: input.level,
        estimatedHours: input.estimatedHours ?? 1,
        price: input.price ?? 0,
        currency: input.currency ?? "VND",
        instructorName: input.instructorName ?? "",
        instructorTitle: input.instructorTitle ?? "",
        thumbnailGradient: input.thumbnailGradient ?? "",
        skills: input.skills ?? [],
        learningOutcomes: input.learningOutcomes ?? [],
        published: input.published,
      });
    } else {
      const current = await this.getStudioCourseDetail(courseId);
      payload = normalizeCoursePayload({
        title: input.title ?? current.title,
        subtitle: input.subtitle ?? current.subtitle,
        description: input.description ?? current.description,
        category: input.category ?? current.category,
        level: input.level ?? current.level,
        estimatedHours: input.estimatedHours ?? current.estimatedHours,
        price: input.price ?? current.price ?? 0,
        currency: input.currency ?? current.currency ?? "VND",
        instructorName: input.instructorName ?? current.instructor.name,
        instructorTitle: input.instructorTitle ?? current.instructor.title,
        thumbnailGradient: input.thumbnailGradient ?? current.thumbnailGradient,
        skills: input.skills ?? current.skills,
        learningOutcomes: input.learningOutcomes ?? current.learningOutcomes,
        published: input.published ?? current.published,
      });
    }

    const { data } = await axiosInstance.put<StudioCourseSummary>(
      `${STUDIO_BASE}/${encodeURIComponent(courseId)}`,
      payload,
    );
    return data;
  },

  async toggleCoursePublish(
    courseId: string,
    published?: boolean,
  ): Promise<StudioCourseSummary> {
    const { data } = await axiosInstance.patch<StudioCourseSummary>(
      `${STUDIO_BASE}/${encodeURIComponent(courseId)}/publish`,
      published === undefined ? {} : { published },
    );
    return data;
  },

  async createNewVersion(courseId: string): Promise<StudioCourseSummary> {
    const { data } = await axiosInstance.post<StudioCourseSummary>(
      `${STUDIO_BASE}/${encodeURIComponent(courseId)}/new-version`,
    );
    return data;
  },

  async getCourseVersions(courseId: string): Promise<StudioCourseSummary[]> {
    const { data } = await axiosInstance.get<StudioCourseSummary[]>(
      `${STUDIO_BASE}/${encodeURIComponent(courseId)}/versions`,
    );
    return Array.isArray(data) ? data : [];
  },

  async deleteCourse(courseId: string): Promise<void> {
    await axiosInstance.delete(`${STUDIO_BASE}/${encodeURIComponent(courseId)}`);
  },

  async upsertModule(
    courseId: string,
    input: ModuleUpsertInput,
  ): Promise<StudioCourseSummary> {
    const body = {
      title: input.title.trim(),
      description: input.description?.trim() ?? "",
    };

    if (input.id) {
      const { data } = await axiosInstance.put<StudioCourseSummary>(
        `${STUDIO_BASE}/${encodeURIComponent(courseId)}/modules/${encodeURIComponent(input.id)}`,
        body,
      );
      return data;
    }

    const { data } = await axiosInstance.post<StudioCourseSummary>(
      `${STUDIO_BASE}/${encodeURIComponent(courseId)}/modules`,
      body,
    );
    return data;
  },

  async deleteModule(
    courseId: string,
    moduleId: string,
  ): Promise<StudioCourseSummary> {
    const { data } = await axiosInstance.delete<StudioCourseSummary>(
      `${STUDIO_BASE}/${encodeURIComponent(courseId)}/modules/${encodeURIComponent(moduleId)}`,
    );
    return data;
  },

  async moveModule(
    courseId: string,
    moduleId: string,
    direction: "UP" | "DOWN",
  ): Promise<StudioCourseSummary> {
    const current = await this.getStudioCourseDetail(courseId);
    const sorted = [...current.modules].sort((a, b) => a.order - b.order);
    const pos = sorted.findIndex((mod) => mod.id === moduleId);
    const swapPos = direction === "UP" ? pos - 1 : pos + 1;

    if (pos < 0 || swapPos < 0 || swapPos >= sorted.length) {
      return current;
    }

    [sorted[pos], sorted[swapPos]] = [sorted[swapPos], sorted[pos]];
    const orderedIds = sorted.map((mod) => Number(mod.id));

    const { data } = await axiosInstance.patch<StudioCourseSummary>(
      `${STUDIO_BASE}/${encodeURIComponent(courseId)}/modules/reorder`,
      { orderedIds },
    );
    return data;
  },

  async upsertLesson(
    courseId: string,
    moduleId: string,
    input: LessonUpsertInput,
  ): Promise<{ course: StudioCourseSummary; lesson: OnlineLesson }> {
    const body = normalizeLessonPayload(input);
    const lessonUrl = `${STUDIO_BASE}/${encodeURIComponent(courseId)}/modules/${encodeURIComponent(moduleId)}/lessons`;

    const { data: savedLesson } = input.id
      ? await axiosInstance.put<OnlineLesson>(
          `${lessonUrl}/${encodeURIComponent(input.id)}`,
          body,
        )
      : await axiosInstance.post<OnlineLesson>(lessonUrl, body);

    const course = await this.getStudioCourseDetail(courseId);
    return { course, lesson: savedLesson };
  },

  async deleteLesson(
    courseId: string,
    moduleId: string,
    lessonId: string,
  ): Promise<StudioCourseSummary> {
    const { data } = await axiosInstance.delete<StudioCourseSummary>(
      `${STUDIO_BASE}/${encodeURIComponent(courseId)}/modules/${encodeURIComponent(moduleId)}/lessons/${encodeURIComponent(lessonId)}`,
    );
    return data;
  },

  async moveLesson(
    courseId: string,
    moduleId: string,
    lessonId: string,
    direction: "UP" | "DOWN",
  ): Promise<StudioCourseSummary> {
    const current = await this.getStudioCourseDetail(courseId);
    const targetModule = current.modules.find((mod) => mod.id === moduleId);
    if (!targetModule) {
      throw new Error(`Module not found: ${moduleId}`);
    }

    const sorted = [...targetModule.lessons].sort((a, b) => a.order - b.order);
    const pos = sorted.findIndex((lesson) => lesson.id === lessonId);
    const swapPos = direction === "UP" ? pos - 1 : pos + 1;

    if (pos < 0 || swapPos < 0 || swapPos >= sorted.length) {
      return current;
    }

    [sorted[pos], sorted[swapPos]] = [sorted[swapPos], sorted[pos]];
    const orderedIds = sorted.map((lesson) => Number(lesson.id));

    const { data } = await axiosInstance.patch<StudioCourseSummary>(
      `${STUDIO_BASE}/${encodeURIComponent(courseId)}/modules/${encodeURIComponent(moduleId)}/lessons/reorder`,
      { orderedIds },
    );
    return data;
  },

  async getCategories(): Promise<CourseCategory[]> {
    const { data } = await axiosInstance.get<CourseCategory[]>(
      `${STUDIO_BASE}/categories`,
    );
    return data ?? [];
  },

  async createCategory(name: string): Promise<CourseCategory> {
    const { data } = await axiosInstance.post<CourseCategory>(
      `${STUDIO_BASE}/categories`,
      { name },
    );
    return data;
  },

  async deleteCategory(categoryId: string): Promise<void> {
    await axiosInstance.delete(
      `${STUDIO_BASE}/categories/${encodeURIComponent(categoryId)}`,
    );
  },
};

// Courses always use backend IDs, including when the media demo adapter is enabled.
export function usesMockOnlineCourses(): boolean {
  return false;
}
