import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { onlineCourseApi } from "@/features/coursemanagement/api/online-course.api";
import type { OnlineCourseFilters } from "@/features/coursemanagement/types/online-course.types";
import { usePermissions } from "@/shared/hooks/usePermissions";

export const onlineCourseKeys = {
  all: ["online-courses"] as const,
  list: (userKey: string, filters?: OnlineCourseFilters) =>
    ["online-courses", "list", userKey, filters ?? {}] as const,
  enrolled: (userKey: string) =>
    ["online-courses", "enrolled", userKey] as const,
  detail: (userKey: string, courseId: string) =>
    ["online-courses", "detail", userKey, courseId] as const,
};

function useLearnerKey(): string {
  const { user } = usePermissions();
  return user.email || "trainee-demo";
}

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
