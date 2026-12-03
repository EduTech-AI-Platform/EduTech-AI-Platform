import { lessonMediaApi } from "@/features/coursemanagement/api/lesson-media.api";
import { onlineCourseApi } from "@/features/coursemanagement/api/online-course.api";
import type {
  CourseUpsertInput,
  LessonUpsertInput,
  ModuleUpsertInput,
  OnlineCourseFilters,
  OnlineSlideItem,
} from "@/features/coursemanagement/types/online-course.types";
import { usePermissions } from "@/shared/hooks/usePermissions";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

export const onlineCourseKeys = {
  all: ["online-courses"] as const,
  list: (userKey: string, filters?: OnlineCourseFilters) =>
    ["online-courses", "list", userKey, filters ?? {}] as const,
  enrolled: (userKey: string) =>
    ["online-courses", "enrolled", userKey] as const,
  detail: (userKey: string, courseId: string) =>
    ["online-courses", "detail", userKey, courseId] as const,
  studioList: () => ["online-courses", "studio", "list"] as const,
  studioDetail: (courseId: string) =>
    ["online-courses", "studio", "detail", courseId] as const,
  mediaJob: (courseId: string, lessonId: string) =>
    ["online-courses", "media-job", courseId, lessonId] as const,
};

function useLearnerKey(): string {
  const { user } = usePermissions();
  return user.email || "trainee-demo";
}

// --- Learner Hooks ---

export function useOnlineCoursesQuery(filters?: OnlineCourseFilters) {
  const userKey = useLearnerKey();
  return useQuery({
    queryKey: onlineCourseKeys.list(userKey, filters),
    queryFn: () => onlineCourseApi.getCourses(userKey, filters),
  });
}

export function useEnrolledOnlineCoursesQuery() {
  const userKey = useLearnerKey();
  return useQuery({
    queryKey: onlineCourseKeys.enrolled(userKey),
    queryFn: () => onlineCourseApi.getEnrolledCourses(userKey),
  });
}

export function useOnlineCourseDetailQuery(courseId?: string) {
  const userKey = useLearnerKey();
  return useQuery({
    queryKey: onlineCourseKeys.detail(userKey, courseId ?? ""),
    queryFn: () => onlineCourseApi.getCourseDetail(userKey, courseId ?? ""),
    enabled: Boolean(courseId),
  });
}

export function useEnrollOnlineCourseMutation() {
  const userKey = useLearnerKey();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (courseId: string) => onlineCourseApi.enrollCourse(userKey, courseId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: onlineCourseKeys.all });
    },
  });
}

export function useSetActiveLessonMutation() {
  const userKey = useLearnerKey();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ courseId, lessonId }: { courseId: string; lessonId: string }) =>
      onlineCourseApi.setActiveLesson(userKey, courseId, lessonId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: onlineCourseKeys.all });
    },
  });
}

export function useToggleLessonCompleteMutation() {
  const userKey = useLearnerKey();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({
      courseId,
      lessonId,
      completed,
    }: {
      courseId: string;
      lessonId: string;
      completed?: boolean;
    }) => onlineCourseApi.toggleLessonComplete(userKey, courseId, lessonId, completed),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: onlineCourseKeys.all });
    },
  });
}

export function useSubmitLessonQuizMutation() {
  const userKey = useLearnerKey();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({
      courseId,
      lessonId,
      scorePercent,
    }: {
      courseId: string;
      lessonId: string;
      scorePercent: number;
    }) => onlineCourseApi.submitLessonQuiz(userKey, courseId, lessonId, scorePercent),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: onlineCourseKeys.all });
    },
  });
}

// --- Admin / Instructor Studio Hooks ---

export function useStudioCoursesQuery() {
  return useQuery({
    queryKey: onlineCourseKeys.studioList(),
    queryFn: () => onlineCourseApi.getStudioCourses(),
  });
}

export function useStudioCourseDetailQuery(courseId?: string) {
  return useQuery({
    queryKey: onlineCourseKeys.studioDetail(courseId ?? ""),
    queryFn: () => onlineCourseApi.getStudioCourseDetail(courseId ?? ""),
    enabled: Boolean(courseId),
  });
}

export function useCreateCourseMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: CourseUpsertInput) => onlineCourseApi.createCourse(input),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: onlineCourseKeys.all });
    },
  });
}

export function useUpdateCourseMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({
      courseId,
      patch,
    }: {
      courseId: string;
      patch: Partial<CourseUpsertInput>;
    }) => onlineCourseApi.updateCourse(courseId, patch),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: onlineCourseKeys.all });
    },
  });
}

export function useTogglePublishCourseMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ courseId, published }: { courseId: string; published?: boolean }) =>
      onlineCourseApi.toggleCoursePublish(courseId, published),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: onlineCourseKeys.all });
    },
  });
}

export function useDeleteCourseMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (courseId: string) => onlineCourseApi.deleteCourse(courseId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: onlineCourseKeys.all });
    },
  });
}

export function useUpsertModuleMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ courseId, input }: { courseId: string; input: ModuleUpsertInput }) =>
      onlineCourseApi.upsertModule(courseId, input),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: onlineCourseKeys.all });
    },
  });
}

export function useDeleteModuleMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ courseId, moduleId }: { courseId: string; moduleId: string }) =>
      onlineCourseApi.deleteModule(courseId, moduleId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: onlineCourseKeys.all });
    },
  });
}

export function useMoveModuleMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({
      courseId,
      moduleId,
      direction,
    }: {
      courseId: string;
      moduleId: string;
      direction: "UP" | "DOWN";
    }) => onlineCourseApi.moveModule(courseId, moduleId, direction),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: onlineCourseKeys.all });
    },
  });
}

export function useUpsertLessonMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({
      courseId,
      moduleId,
      input,
    }: {
      courseId: string;
      moduleId: string;
      input: LessonUpsertInput;
    }) => onlineCourseApi.upsertLesson(courseId, moduleId, input),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: onlineCourseKeys.all });
    },
  });
}

export function useDeleteLessonMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({
      courseId,
      moduleId,
      lessonId,
    }: {
      courseId: string;
      moduleId: string;
      lessonId: string;
    }) => onlineCourseApi.deleteLesson(courseId, moduleId, lessonId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: onlineCourseKeys.all });
    },
  });
}

export function useMoveLessonMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({
      courseId,
      moduleId,
      lessonId,
      direction,
    }: {
      courseId: string;
      moduleId: string;
      lessonId: string;
      direction: "UP" | "DOWN";
    }) => onlineCourseApi.moveLesson(courseId, moduleId, lessonId, direction),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: onlineCourseKeys.all });
    },
  });
}

// --- AI Lesson Media Studio Hooks ---

export function useLessonMediaJobQuery(courseId?: string, lessonId?: string) {
  return useQuery({
    queryKey: onlineCourseKeys.mediaJob(courseId ?? "", lessonId ?? ""),
    queryFn: () => lessonMediaApi.getLessonJob(courseId ?? "", lessonId ?? ""),
    enabled: Boolean(courseId && lessonId),
  });
}

export function useGenerateAiSlidesMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (params: {
      courseId: string;
      lessonId: string;
      topicPrompt: string;
      objectives: string;
      slideCount?: number;
      voiceId?: string;
    }) => lessonMediaApi.generateSlides(params),
    onSuccess: (_data, vars) => {
      queryClient.invalidateQueries({
        queryKey: onlineCourseKeys.mediaJob(vars.courseId, vars.lessonId),
      });
    },
  });
}

export function useComposeLessonVideoMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (params: {
      courseId: string;
      lessonId: string;
      slides: OnlineSlideItem[];
      voiceId: string;
      topicPrompt?: string;
      objectives?: string;
    }) => lessonMediaApi.composeLectureVideo(params),
    onSuccess: (_data, vars) => {
      queryClient.invalidateQueries({
        queryKey: onlineCourseKeys.mediaJob(vars.courseId, vars.lessonId),
      });
    },
  });
}

export function useRegenerateSlidesMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (params: {
      courseId: string;
      lessonId: string;
      slideIds: string[];
      voiceId: string;
      slides?: OnlineSlideItem[];
    }) => lessonMediaApi.regenerateSlides(params),
    onSuccess: (_data, vars) => {
      queryClient.invalidateQueries({
        queryKey: onlineCourseKeys.mediaJob(vars.courseId, vars.lessonId),
      });
    },
  });
}
