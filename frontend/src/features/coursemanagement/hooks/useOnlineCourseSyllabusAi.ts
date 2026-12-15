import { onlineCourseSyllabusAiApi } from "@/features/coursemanagement/api/online-course-syllabus-ai.api";
import { onlineCourseKeys } from "@/features/coursemanagement/hooks/useOnlineCourses";
import type {
  ApplySyllabusExistingCourseRequest,
  ApplySyllabusNewCourseRequest,
  GenerateSyllabusRequest,
  UpdateAiSettingsInput,
} from "@/features/coursemanagement/types/online-course-syllabus-ai.types";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

export const syllabusAiKeys = {
  settings: ["online-courses", "studio", "ai-settings"] as const,
};

export function useAiSettingsQuery() {
  return useQuery({
    queryKey: syllabusAiKeys.settings,
    queryFn: () => onlineCourseSyllabusAiApi.getAiSettings(),
  });
}

export function useUpdateAiSettingsMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: UpdateAiSettingsInput) =>
      onlineCourseSyllabusAiApi.updateAiSettings(input),
    onSuccess: (data) => {
      queryClient.setQueryData(syllabusAiKeys.settings, data);
      queryClient.invalidateQueries({ queryKey: syllabusAiKeys.settings });
    },
  });
}

export function useClearAiSettingsMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: () => onlineCourseSyllabusAiApi.clearAiSettings(),
    onSuccess: (data) => {
      queryClient.setQueryData(syllabusAiKeys.settings, data);
      queryClient.invalidateQueries({ queryKey: syllabusAiKeys.settings });
    },
  });
}

export function useActivateAiKeyMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (keyId: number) => onlineCourseSyllabusAiApi.activateAiKey(keyId),
    onSuccess: (data) => {
      queryClient.setQueryData(syllabusAiKeys.settings, data);
      queryClient.invalidateQueries({ queryKey: syllabusAiKeys.settings });
    },
  });
}

export function useToggleAiKeyActiveMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ keyId, active }: { keyId: number; active: boolean }) =>
      onlineCourseSyllabusAiApi.toggleAiKeyActive(keyId, active),
    onSuccess: (data) => {
      queryClient.setQueryData(syllabusAiKeys.settings, data);
      queryClient.invalidateQueries({ queryKey: syllabusAiKeys.settings });
    },
  });
}

export function useDeleteAiKeyMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (keyId: number) => onlineCourseSyllabusAiApi.deleteAiKey(keyId),
    onSuccess: (data) => {
      queryClient.setQueryData(syllabusAiKeys.settings, data);
      queryClient.invalidateQueries({ queryKey: syllabusAiKeys.settings });
    },
  });
}

export function useGenerateSyllabusMutation() {
  return useMutation({
    mutationFn: ({
      request,
      signal,
    }: {
      request: GenerateSyllabusRequest;
      signal?: AbortSignal;
    }) => onlineCourseSyllabusAiApi.generateSyllabus(request, signal),
  });
}

export function useApplySyllabusNewCourseMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (request: ApplySyllabusNewCourseRequest) =>
      onlineCourseSyllabusAiApi.applyNewCourse(request),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["online-courses", "studio"] });
      queryClient.invalidateQueries({ queryKey: onlineCourseKeys.all });
    },
  });
}

export function useApplySyllabusExistingCourseMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({
      courseId,
      request,
    }: {
      courseId: string;
      request: ApplySyllabusExistingCourseRequest;
    }) => onlineCourseSyllabusAiApi.applyExistingCourse(courseId, request),
    onSuccess: (_data, variables) => {
      queryClient.invalidateQueries({ queryKey: ["online-courses", "studio"] });
      queryClient.invalidateQueries({
        queryKey: onlineCourseKeys.studioDetail(variables.courseId),
      });
    },
  });
}
