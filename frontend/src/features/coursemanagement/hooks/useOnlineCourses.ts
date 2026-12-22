import { COURSE_CATEGORIES } from "@/features/coursemanagement/components/online-course-studio/course-studio-constants";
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
  studioVersions: (courseId: string) =>
    ["online-courses", "studio", "versions", courseId] as const,
  mediaJob: (courseId: string, lessonId: string) =>
    ["online-courses", "media-job", courseId, lessonId] as const,
  courseMediaJobsPrefix: (courseId: string) =>
    ["online-courses", "course-media-jobs", courseId] as const,
  courseMediaJobs: (courseId: string, lessonIds: string[]) =>
    [
      "online-courses",
      "course-media-jobs",
      courseId,
      [...lessonIds].sort().join(","),
    ] as const,
};

function useLearnerKey(): string {
  const { user } = usePermissions();
  return user.email || "trainee-demo";
}

// --- Learner Hooks ---

export function useCourseCategoryOptions(): string[] {
  const { data } = useQuery({
    queryKey: ["studio-course-categories"],
    queryFn: () => onlineCourseApi.getCategories(),
  });
  const names = (data ?? []).map((c) => c.name).filter(Boolean);
  return names.length > 0 ? names : COURSE_CATEGORIES;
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

export function useCreateCourseCheckoutMutation() {
  return useMutation({
    mutationFn: (courseId: string) => onlineCourseApi.createCourseCheckout(courseId),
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
      queryClient.invalidateQueries({ queryKey: ["online-certificates"] });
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
      queryClient.invalidateQueries({ queryKey: ["online-certificates"] });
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

export function useStudioCourseVersionsQuery(courseId?: string) {
  return useQuery({
    queryKey: onlineCourseKeys.studioVersions(courseId ?? ""),
    queryFn: () => onlineCourseApi.getCourseVersions(courseId ?? ""),
    enabled: Boolean(courseId),
  });
}

export function useCreateCourseVersionMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (courseId: string) => onlineCourseApi.createNewVersion(courseId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: onlineCourseKeys.all });
    },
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
    refetchInterval: (query) => {
      const status = query.state.data?.status;
      return status === "QUEUED" || status === "RUNNING" || query.state.data?.syncStatus === "PENDING" ? 1500 : false;
    },
  });
}

export function useCourseSlideJobsQuery(
  courseId?: string,
  lessonIds: string[] = [],
  enabled = true,
) {
  return useQuery({
    queryKey: onlineCourseKeys.courseMediaJobs(courseId ?? "", lessonIds),
    queryFn: () => lessonMediaApi.getCourseSlideJobs(courseId ?? "", lessonIds),
    enabled: enabled && Boolean(courseId) && lessonIds.length > 0,
    refetchInterval: (query) => {
      const jobs = query.state.data;
      return jobs?.some(
        (j) => j.status === "QUEUED" || j.status === "RUNNING",
      )
        ? 3000
        : false;
    },
  });
}

export function useBatchGenerateSlidesMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (
      payload: import("@/features/coursemanagement/types/lesson-media.types").BatchGenerateSlidesPayload,
    ) => lessonMediaApi.generateSlidesBatch(payload),
    onSuccess: (result, vars) => {
      queryClient.invalidateQueries({
        queryKey: onlineCourseKeys.courseMediaJobsPrefix(vars.courseId),
      });
      for (const job of result.jobs) {
        queryClient.setQueryData(
          onlineCourseKeys.mediaJob(vars.courseId, job.lessonId),
          job,
        );
      }
      for (const item of vars.lessons) {
        queryClient.invalidateQueries({
          queryKey: onlineCourseKeys.mediaJob(vars.courseId, item.lessonId),
        });
      }
    },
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
      inputType?: "SYSTEM_SLIDES" | "PROMPT";
      outputStyle?: "SLIDE_ANIMATED" | "WEB_ANIMATED";
      customInstructions?: string;
      customPrompt?: string;
      narrationLanguage?: import("@/features/coursemanagement/types/slide-studio.types").NarrationLanguage;
      templateId?: string;
      outlineId?: string;
      outlineOverrideText?: string;
      outlineMode?: import("@/features/coursemanagement/types/slide-studio.types").OutlineUsageMode;
      aspectRatio?: import("@/features/coursemanagement/types/slide-studio.types").SlideAspectRatio;
      slideCount?: number;
      voiceId?: string;
      useKnowledgeBase?: boolean;
      knowledgeDocumentIds?: string[];
      onEnqueued?: (job: import("@/features/coursemanagement/types/lesson-media.types").LessonMediaJob) => void;
    }) => {
      const { onEnqueued, ...apiParams } = params;
      let notifiedEnqueued = false;
      return lessonMediaApi.generateSlides({
        ...apiParams,
        onProgress: (job) => {
          queryClient.setQueryData(
            onlineCourseKeys.mediaJob(params.courseId, params.lessonId),
            job,
          );
          if (!notifiedEnqueued) {
            notifiedEnqueued = true;
            onEnqueued?.(job);
          }
        },
      });
    },
    onSuccess: (data, vars) => {
      queryClient.setQueryData(
        onlineCourseKeys.mediaJob(vars.courseId, vars.lessonId),
        data,
      );
    },
  });
}

export function useUpdateDeckSlidesMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (params: {
      courseId: string;
      lessonId: string;
      deckId: string;
      version?: number;
      slides: OnlineSlideItem[];
    }) => lessonMediaApi.updateDeckSlides(params),
    onSuccess: (data, vars) => {
      queryClient.setQueryData(
        onlineCourseKeys.mediaJob(vars.courseId, vars.lessonId),
        data,
      );
    },
  });
}

export function useExportSlideImagesMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (params: {
      courseId: string;
      lessonId: string;
      deckId: string;
    }) =>
      lessonMediaApi.exportSlideImages({
        ...params,
        onProgress: (job) => {
          queryClient.setQueryData(
            onlineCourseKeys.mediaJob(params.courseId, params.lessonId),
            job,
          );
        },
      }),
    onSuccess: (data, vars) => {
      queryClient.setQueryData(
        onlineCourseKeys.mediaJob(vars.courseId, vars.lessonId),
        data,
      );
    },
  });
}

export type PromptVideoAction =
  | {
      type: "generate";
      prompt: string;
      lessonTitle?: string;
      lessonSummary?: string;
      options?: Parameters<typeof lessonMediaApi.generatePromptVideo>[0]["options"];
      useKnowledgeBase?: boolean;
      knowledgeDocumentIds?: string[];
    }
  | { type: "feedback"; planId: string; feedback: string }
  | { type: "proceed"; planId: string }
  | { type: "regenerate"; jobId: string; sceneId: string; instruction?: string };

export const promptPlanQueryKey = (planId: string) => ["prompt-video-plan", planId];

export function usePromptVideoMutation(
  courseId: string,
  lessonId: string,
  options?: {
    onEnqueued?: (
      job: import("@/features/coursemanagement/types/lesson-media.types").LessonMediaJob,
      action: PromptVideoAction,
    ) => void;
  },
) {
  const queryClient = useQueryClient();
  const key = onlineCourseKeys.mediaJob(courseId, lessonId);
  return useMutation({
    mutationFn: (action: PromptVideoAction) => {
      let notifiedEnqueued = false;
      const onProgress: Parameters<typeof lessonMediaApi.generatePromptVideo>[0]["onProgress"] = job => {
        queryClient.setQueryData(key, job);
        if (!notifiedEnqueued && action.type !== "feedback") {
          notifiedEnqueued = true;
          options?.onEnqueued?.(job, action);
        }
      };
      switch (action.type) {
        case "generate":
          return lessonMediaApi.generatePromptVideo({
            courseId,
            lessonId,
            prompt: action.prompt,
            ...(action.lessonTitle?.trim() && { lessonTitle: action.lessonTitle }),
            ...(action.lessonSummary?.trim() && { lessonSummary: action.lessonSummary }),
            ...(action.options && { options: action.options }),
            ...(action.useKnowledgeBase && { useKnowledgeBase: true }),
            ...(action.knowledgeDocumentIds?.length && {
              knowledgeDocumentIds: action.knowledgeDocumentIds,
            }),
            onProgress,
          });
        case "feedback":
          return lessonMediaApi.sendOutlineFeedback(action.planId, action.feedback, onProgress);
        case "proceed":
          return lessonMediaApi.proceedPromptPlan(action.planId, onProgress);
        case "regenerate":
          return lessonMediaApi.regenerateScene(action.jobId, action.sceneId, action.instruction, onProgress);
      }
    },
    onSuccess: async (job) => {
      queryClient.setQueryData(key, job);
      if (job.planId) await queryClient.invalidateQueries({ queryKey: promptPlanQueryKey(job.planId) });
      if (job.status === "SUCCEEDED") void queryClient.invalidateQueries({ queryKey: onlineCourseKeys.all });
    },
  });
}

export function useComposeLessonVideoMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (params: {
      deckId?: string;
      version?: number;
      courseId: string;
      lessonId: string;
      slides: OnlineSlideItem[];
      voiceId: string;
      topicPrompt?: string;
      objectives?: string;
      onEnqueued?: (job: import("@/features/coursemanagement/types/lesson-media.types").LessonMediaJob) => void;
    }) => {
      const { onEnqueued, ...apiParams } = params;
      let notifiedEnqueued = false;
      return lessonMediaApi.composeLectureVideo({
        ...apiParams,
        onProgress: job => {
          queryClient.setQueryData(onlineCourseKeys.mediaJob(params.courseId, params.lessonId), job);
          if (!notifiedEnqueued) {
            notifiedEnqueued = true;
            onEnqueued?.(job);
          }
        },
      });
    },
    onSuccess: (data, vars) => {
      queryClient.setQueryData(onlineCourseKeys.mediaJob(vars.courseId,vars.lessonId),data);
      queryClient.invalidateQueries({queryKey: onlineCourseKeys.all});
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
      deckId?: string;
      version?: number;
      courseId: string;
      lessonId: string;
      slideIds: string[];
      voiceId: string;
      slides?: OnlineSlideItem[];
      onEnqueued?: (job: import("@/features/coursemanagement/types/lesson-media.types").LessonMediaJob) => void;
    }) => {
      const { onEnqueued, ...apiParams } = params;
      let notifiedEnqueued = false;
      return lessonMediaApi.regenerateSlides({
        ...apiParams,
        onProgress: job => {
          queryClient.setQueryData(onlineCourseKeys.mediaJob(params.courseId, params.lessonId), job);
          if (!notifiedEnqueued) {
            notifiedEnqueued = true;
            onEnqueued?.(job);
          }
        },
      });
    },
    onSuccess: (data, vars) => {
      queryClient.setQueryData(onlineCourseKeys.mediaJob(vars.courseId,vars.lessonId),data);
      queryClient.invalidateQueries({queryKey: onlineCourseKeys.all});
      queryClient.invalidateQueries({
        queryKey: onlineCourseKeys.mediaJob(vars.courseId, vars.lessonId),
      });
    },
  });
}


export function useMediaVersionsQuery(deckId?: string) {
  return useQuery({queryKey: [...onlineCourseKeys.all,"versions",deckId],queryFn: () => lessonMediaApi.getVersions(deckId!),enabled: Boolean(deckId)});
}
export function useRollbackMediaMutation() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (params: {courseId: string; lessonId: string; deckId: string; version: number}) => lessonMediaApi.rollback(params.deckId,params.version),
    onSuccess: (job,params) => {
      client.setQueryData(onlineCourseKeys.mediaJob(params.courseId,params.lessonId),job);
      void client.invalidateQueries({queryKey: onlineCourseKeys.all});
    },
  });
}
