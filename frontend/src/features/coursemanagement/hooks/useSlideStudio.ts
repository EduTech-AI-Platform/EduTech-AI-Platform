import { shouldUseMockMediaAdapter } from "@/features/coursemanagement/api/lesson-media.api";
import { slideStudioApi } from "@/features/coursemanagement/api/slide-studio.api";
import { onlineCourseKeys } from "@/features/coursemanagement/hooks/useOnlineCourses";
import type {
  AddSlideInput,
  BulkDeleteSlidesInput,
  BulkPatchSlidesInput,
  DeckReview,
  PatchSlideInput,
  RegenerateSlideInput,
  ReorderSlidesInput,
  ReviewDeckInput,
  UpdateDeckTemplateInput,
} from "@/features/coursemanagement/types/slide-studio.types";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

export const slideStudioKeys = {
  templates: (courseId?: string) => ["slide-studio", "templates", courseId ?? "all"] as const,
  courseOutlines: (courseId: string) =>
    ["slide-studio", "course-outlines", courseId] as const,
  outlines: (courseId: string, lessonId: string) =>
    ["slide-studio", "outlines", courseId, lessonId] as const,
  deckReview: (deckId: string) => ["slide-studio", "deck-review", deckId] as const,
};

export function useSlideTemplatesQuery(courseId?: string, enabled = true) {
  return useQuery({
    queryKey: slideStudioKeys.templates(courseId),
    queryFn: () => slideStudioApi.listTemplates(courseId),
    enabled,
  });
}

export function useUploadSlideTemplateMutation(courseId?: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ file, name }: { file: File; name?: string }) =>
      slideStudioApi.uploadTemplate(file, { name, courseId }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["slide-studio", "templates"] });
    },
  });
}

export function useDeleteSlideTemplateMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (templateId: string) => slideStudioApi.deleteTemplate(templateId),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["slide-studio", "templates"] });
    },
  });
}

export function useLessonOutlinesQuery(
  courseId: string | undefined,
  lessonId: string | undefined,
  enabled = true,
) {
  return useQuery({
    queryKey: slideStudioKeys.outlines(courseId ?? "", lessonId ?? ""),
    queryFn: () => slideStudioApi.listLessonOutlines(courseId!, lessonId!),
    enabled: enabled && Boolean(courseId && lessonId),
  });
}

export function useCourseOutlinesQuery(
  courseId: string | undefined,
  enabled = true,
) {
  return useQuery({
    queryKey: slideStudioKeys.courseOutlines(courseId ?? ""),
    queryFn: async () => {
      if (shouldUseMockMediaAdapter() || !courseId || !/^\d+$/.test(courseId)) {
        return [];
      }
      return slideStudioApi.listCourseOutlines(courseId);
    },
    enabled: enabled && Boolean(courseId),
  });
}

export function useUploadCourseDocxOutlineMutation(courseId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ file, lessonId }: { file: File; lessonId?: string }) =>
      slideStudioApi.uploadDocxOutline(file, courseId, lessonId),
    onSuccess: (_data, vars) => {
      void queryClient.invalidateQueries({
        queryKey: slideStudioKeys.courseOutlines(courseId),
      });
      if (vars.lessonId) {
        void queryClient.invalidateQueries({
          queryKey: slideStudioKeys.outlines(courseId, vars.lessonId),
        });
      }
    },
  });
}

export function useUploadDocxOutlineMutation(courseId: string, lessonId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (file: File) => slideStudioApi.uploadDocxOutline(file, courseId, lessonId),
    onSuccess: () => {
      void queryClient.invalidateQueries({
        queryKey: slideStudioKeys.outlines(courseId, lessonId),
      });
    },
  });
}

export function useDeleteLessonOutlineMutation(courseId: string, lessonId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (outlineId: string) => slideStudioApi.deleteOutline(outlineId),
    onSuccess: () => {
      void queryClient.invalidateQueries({
        queryKey: slideStudioKeys.outlines(courseId, lessonId),
      });
    },
  });
}

export function useDeckReviewQuery(deckId: string | undefined, enabled = true) {
  return useQuery({
    queryKey: slideStudioKeys.deckReview(deckId ?? ""),
    queryFn: () => slideStudioApi.getDeckReview(deckId!),
    enabled: enabled && Boolean(deckId),
  });
}

function useInvalidateDeck(deckId: string, courseId: string, lessonId: string) {
  const queryClient = useQueryClient();
  return (updatedReview?: DeckReview) => {
    if (updatedReview) {
      queryClient.setQueryData(slideStudioKeys.deckReview(deckId), updatedReview);
    } else {
      void queryClient.invalidateQueries({ queryKey: slideStudioKeys.deckReview(deckId) });
    }
    void queryClient.invalidateQueries({ queryKey: onlineCourseKeys.mediaJob(courseId, lessonId) });
  };
}

export function usePatchSlideMutation(deckId: string, courseId: string, lessonId: string) {
  const invalidate = useInvalidateDeck(deckId, courseId, lessonId);
  return useMutation({
    mutationFn: ({ slideId, input }: { slideId: string; input: PatchSlideInput }) =>
      slideStudioApi.patchSlide(deckId, slideId, input),
    onSuccess: invalidate,
  });
}

export function useAddSlideMutation(deckId: string, courseId: string, lessonId: string) {
  const invalidate = useInvalidateDeck(deckId, courseId, lessonId);
  return useMutation({
    mutationFn: (input: AddSlideInput) => slideStudioApi.addSlide(deckId, input),
    onSuccess: invalidate,
  });
}

export function useDeleteSlideMutation(deckId: string, courseId: string, lessonId: string) {
  const invalidate = useInvalidateDeck(deckId, courseId, lessonId);
  return useMutation({
    mutationFn: ({
      slideId,
      expectedVersion,
    }: {
      slideId: string;
      expectedVersion?: number;
    }) => slideStudioApi.deleteSlide(deckId, slideId, expectedVersion),
    onSuccess: invalidate,
  });
}

export function useBulkPatchSlidesMutation(deckId: string, courseId: string, lessonId: string) {
  const invalidate = useInvalidateDeck(deckId, courseId, lessonId);
  return useMutation({
    mutationFn: (input: BulkPatchSlidesInput) => slideStudioApi.bulkPatchSlides(deckId, input),
    onSuccess: invalidate,
  });
}

export function useBulkDeleteSlidesMutation(deckId: string, courseId: string, lessonId: string) {
  const invalidate = useInvalidateDeck(deckId, courseId, lessonId);
  return useMutation({
    mutationFn: (input: BulkDeleteSlidesInput) => slideStudioApi.bulkDeleteSlides(deckId, input),
    onSuccess: invalidate,
  });
}

export function useReorderSlidesMutation(deckId: string, courseId: string, lessonId: string) {
  const invalidate = useInvalidateDeck(deckId, courseId, lessonId);
  return useMutation({
    mutationFn: (input: ReorderSlidesInput) => slideStudioApi.reorderSlides(deckId, input),
    onSuccess: invalidate,
  });
}

export function useRegenerateSlideMutation(deckId: string, courseId: string, lessonId: string) {
  const invalidate = useInvalidateDeck(deckId, courseId, lessonId);
  return useMutation({
    mutationFn: ({ slideId, input }: { slideId: string; input: RegenerateSlideInput }) =>
      slideStudioApi.regenerateSlide(deckId, slideId, input),
    onSuccess: invalidate,
  });
}

export function useRegenerateSlideVisualMutation(
  deckId: string,
  courseId: string,
  lessonId: string,
) {
  const invalidate = useInvalidateDeck(deckId, courseId, lessonId);
  return useMutation({
    mutationFn: ({
      slideId,
      input,
    }: {
      slideId: string;
      input?: Partial<RegenerateSlideInput>;
    }) => slideStudioApi.regenerateSlideVisual(deckId, slideId, input),
    onSuccess: invalidate,
  });
}

export function useDeleteSlideVisualMutation(
  deckId: string,
  courseId: string,
  lessonId: string,
) {
  const invalidate = useInvalidateDeck(deckId, courseId, lessonId);
  return useMutation({
    mutationFn: ({
      slideId,
      expectedVersion,
    }: {
      slideId: string;
      expectedVersion?: number;
    }) => slideStudioApi.deleteSlideVisual(deckId, slideId, expectedVersion),
    onSuccess: invalidate,
  });
}

export function useReviewDeckMutation(deckId: string, courseId: string, lessonId: string) {
  const invalidate = useInvalidateDeck(deckId, courseId, lessonId);
  return useMutation({
    mutationFn: (input: ReviewDeckInput) => slideStudioApi.reviewDeck(deckId, input),
    onSuccess: invalidate,
  });
}

export function useUpdateDeckTemplateMutation(
  deckId: string,
  courseId: string,
  lessonId: string,
) {
  const invalidate = useInvalidateDeck(deckId, courseId, lessonId);
  return useMutation({
    mutationFn: (input: UpdateDeckTemplateInput) =>
      slideStudioApi.updateDeckTemplate(deckId, input),
    onSuccess: invalidate,
  });
}
