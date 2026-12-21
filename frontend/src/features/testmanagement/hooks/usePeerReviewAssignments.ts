import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { createReviewAssignmentPreviewGateway } from "@/features/testmanagement/api/peer_review_preview.api";
import type {
  ReviewAllocationInput,
  ReviewAllocationResult,
  ReviewAssignmentPreviewGateway,
  ReviewAllocationPreview,
  ReviewAssignmentDeadlineInput,
  ReviewAssignmentOptions,
} from "@/features/testmanagement/types/peer_review";

// Keep credentials out of query keys while separating login sessions.
let cachedToken: string | null | undefined;
let sessionScope = "";
function currentSessionScope() {
  const token = localStorage.getItem("token");
  if (token !== cachedToken) { cachedToken = token; sessionScope = crypto.randomUUID(); }
  return sessionScope;
}

export function usePeerReviewAssignments(
  providedGateway?: ReviewAssignmentPreviewGateway,
  live = false,
) {
  const [gateway] = useState(
    () => providedGateway ?? createReviewAssignmentPreviewGateway(),
  );
  const [instanceId] = useState(() => crypto.randomUUID());
  const [results, setResults] = useState<
    Record<string, ReviewAllocationResult>
  >({});
  const client = useQueryClient();
  const queryKey = ["peer-review-assignment-preview", live ? "live" : "preview", live ? currentSessionScope() : instanceId];
  const options = useQuery({
    queryKey,
    queryFn: gateway.load,
    staleTime: live ? 60_000 : 0,
    gcTime: live ? 10 * 60_000 : 5 * 60_000,
    refetchOnWindowFocus: false,
    retry: false,
  });
  const allocation = useMutation({
    mutationFn: (input: ReviewAllocationInput) => gateway.allocate(input),
    onSuccess: async (result) => {
      await client.invalidateQueries({ queryKey: ["candidate-review-assignments", result.assessmentId] });
      setResults((current) => ({ ...current, [result.assessmentId]: result }));
      client.setQueryData<ReviewAssignmentOptions>(queryKey, current => current ? { ...current, assignments: { ...current.assignments, [result.assessmentId]: result.assignments } } : current);
      await client.invalidateQueries({ queryKey, exact: true });
    },
    retry: false,
  });
  const management = useMutation({
    mutationFn: async (input: { action: "UPDATE"; request: ReviewAssignmentDeadlineInput } | { action: "CANCEL"; assessmentId: string; type: "SELF" | "PEER" | "INSTRUCTOR"; expectedVersion: number; candidateGroupId?: string | null }): Promise<ReviewAllocationPreview[]> => {
      return input.action === "UPDATE" ? await gateway.updateDeadline(input.request) : gateway.cancel(input.assessmentId, input.type, input.expectedVersion, input.candidateGroupId);
    },
    onSuccess: (updated: ReviewAllocationPreview[]) => {
      const assessmentId = updated[0]?.assessmentId;
      if (!assessmentId) return;
      void client.invalidateQueries({ queryKey: ["candidate-review-assignments", assessmentId] });
      void client.invalidateQueries({ queryKey: ["instructor-grading-assignment", assessmentId] });
      const merge = (items: ReviewAllocationPreview[]) => items.map(item => updated.find(row => row.assignmentId === item.assignmentId) ?? item);
      client.setQueryData<ReviewAssignmentOptions>(queryKey, current => current ? { ...current, assignments: { ...current.assignments, [assessmentId]: merge(current.assignments[assessmentId] ?? []) } } : current);
      setResults(current => current[assessmentId] ? { ...current, [assessmentId]: { ...current[assessmentId], assignments: merge(current[assessmentId].assignments) } } : current);
    },
    retry: false,
  });
  return { options, allocation, results, management, configurationSource: gateway.configuration };
}
