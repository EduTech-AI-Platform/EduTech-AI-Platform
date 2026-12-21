import {
  isKnowledgeAdapterDisabled,
  knowledgeBaseApi,
} from "@/features/coursemanagement/api/knowledge-base.api";
import type {
  DocumentVisibility,
  KnowledgeDocumentSummary,
} from "@/features/coursemanagement/types/knowledge-base.types";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useRef } from "react";
import { toast } from "sonner";

export const knowledgeKeys = {
  all: ["knowledge-base"] as const,
  documents: () => [...knowledgeKeys.all, "documents"] as const,
  document: (id: string) => [...knowledgeKeys.all, "document", id] as const,
  courseLinks: (courseId: string) =>
    [...knowledgeKeys.all, "course-links", courseId] as const,
};

export function useKnowledgeDocumentsQuery(enabled = true) {
  return useQuery({
    queryKey: knowledgeKeys.documents(),
    queryFn: () => knowledgeBaseApi.listDocuments(),
    enabled: enabled && !isKnowledgeAdapterDisabled(),
    staleTime: 15_000,
    retry: false,
  });
}

export function useCourseKnowledgeLinksQuery(courseId?: string) {
  const numeric = Boolean(courseId && /^\d+$/.test(courseId));
  return useQuery({
    queryKey: knowledgeKeys.courseLinks(courseId ?? ""),
    queryFn: () => knowledgeBaseApi.listCourseLinks(courseId!),
    enabled: numeric && !isKnowledgeAdapterDisabled(),
    staleTime: 30_000,
    retry: false,
  });
}

export function useUploadKnowledgeDocumentMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({
      file,
      title,
      visibility,
    }: {
      file: File;
      title?: string;
      visibility?: DocumentVisibility;
    }) => knowledgeBaseApi.uploadDocument(file, { title, visibility }),
    onSuccess: (res) => {
      queryClient.setQueryData<KnowledgeDocumentSummary[]>(
        knowledgeKeys.documents(),
        (prev) => {
          const list = prev ?? [];
          const exists = list.some((d) => d.id === res.document.id);
          return exists
            ? list.map((d) => (d.id === res.document.id ? res.document : d))
            : [res.document, ...list];
        },
      );
      void queryClient.invalidateQueries({
        queryKey: knowledgeKeys.documents(),
      });
    },
  });
}

/**
 * Polls selected documents that are still PROCESSING until READY or FAILED.
 */
export function useKnowledgeDocumentPoller(
  selectedIds: string[],
  documents: KnowledgeDocumentSummary[],
) {
  const queryClient = useQueryClient();
  const notifiedRef = useRef<Set<string>>(new Set());

  const processingIds = selectedIds.filter((id) => {
    const doc = documents.find((d) => d.id === id);
    return !doc || doc.status === "PROCESSING";
  });

  useEffect(() => {
    if (processingIds.length === 0 || isKnowledgeAdapterDisabled()) return;

    let cancelled = false;
    const poll = async () => {
      for (const docId of processingIds) {
        if (cancelled) return;
        try {
          const detail = await knowledgeBaseApi.getDocument(docId);
          if (cancelled) return;
          if (detail.status === "READY" || detail.status === "FAILED") {
            queryClient.setQueryData<KnowledgeDocumentSummary[]>(
              knowledgeKeys.documents(),
              (prev) => {
                const list = prev ?? [];
                const exists = list.some((d) => d.id === detail.id);
                return exists
                  ? list.map((d) => (d.id === detail.id ? detail : d))
                  : [detail, ...list];
              },
            );
            if (!notifiedRef.current.has(detail.id)) {
              notifiedRef.current.add(detail.id);
              if (detail.status === "READY") {
                toast.success(`"${detail.original_filename}" is ready to use.`);
              } else {
                toast.error(
                  `Processing failed for "${detail.original_filename}": ${detail.latest_job?.error_message || "Unknown error"}`,
                );
              }
            }
          }
        } catch {
          // Ignore transient poll errors; next tick will retry.
        }
      }
    };

    const timer = window.setInterval(() => {
      void poll();
    }, 2500);

    return () => {
      cancelled = true;
      window.clearInterval(timer);
    };
  }, [processingIds.join(","), queryClient]);

  return {
    hasProcessing: processingIds.length > 0,
  };
}
