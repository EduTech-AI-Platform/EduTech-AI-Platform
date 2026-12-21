import { lessonNoteApi } from "@/features/coursemanagement/api/lesson-note.api";
import type {
  CreateLessonNoteInput,
  LessonNoteSort,
  UpdateLessonNoteInput,
} from "@/features/coursemanagement/types/lesson-note.types";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

export const lessonNoteKeys = {
  all: ["online-lesson-notes"] as const,
  byCourse: (courseId: string) => ["online-lesson-notes", courseId] as const,
  byLesson: (courseId: string, lessonId: string) =>
    ["online-lesson-notes", courseId, lessonId] as const,
  list: (courseId: string, lessonId: string, sort: LessonNoteSort) =>
    ["online-lesson-notes", courseId, lessonId, sort] as const,
};

export function useLessonNotesQuery(
  courseId: string | undefined,
  lessonId: string | undefined,
  sort: LessonNoteSort = "timestamp",
) {
  return useQuery({
    queryKey: lessonNoteKeys.list(courseId ?? "", lessonId ?? "", sort),
    queryFn: () => lessonNoteApi.getLessonNotes(courseId!, lessonId!, sort),
    enabled: Boolean(courseId && lessonId),
  });
}

export function useCourseNotesQuery(courseId: string | undefined) {
  return useQuery({
    queryKey: [...lessonNoteKeys.byCourse(courseId ?? ""), "all-lessons"] as const,
    queryFn: () => lessonNoteApi.getCourseNotes(courseId!),
    enabled: Boolean(courseId),
  });
}

export function useCreateLessonNoteMutation(courseId: string, lessonId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: CreateLessonNoteInput) =>
      lessonNoteApi.createNote(courseId, lessonId, input),
    onSuccess: () => {
      void queryClient.invalidateQueries({
        queryKey: lessonNoteKeys.byCourse(courseId),
      });
    },
  });
}

export function useUpdateLessonNoteMutation(courseId: string, lessonId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({
      noteId,
      input,
    }: {
      noteId: string;
      input: UpdateLessonNoteInput;
    }) => lessonNoteApi.updateNote(courseId, lessonId, noteId, input),
    onSuccess: () => {
      void queryClient.invalidateQueries({
        queryKey: lessonNoteKeys.byCourse(courseId),
      });
    },
  });
}

export function useDeleteLessonNoteMutation(courseId: string, lessonId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (noteId: string) =>
      lessonNoteApi.deleteNote(courseId, lessonId, noteId),
    onSuccess: () => {
      void queryClient.invalidateQueries({
        queryKey: lessonNoteKeys.byCourse(courseId),
      });
    },
  });
}
