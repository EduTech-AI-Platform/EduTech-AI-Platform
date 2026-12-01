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

export function usePeerReviewAssignments(
  providedGateway?: ReviewAssignmentPreviewGateway,
) {
  const [gateway] = useState(
    () => providedGateway ?? createReviewAssignmentPreviewGateway(),
  );
  const [instanceId] = useState(() => crypto.randomUUID());
  const [results, setResults] = useState<
    Record<string, ReviewAllocationResult>
  >({});
  const client = useQueryClient();
  const queryKey = ["peer-review-assignment-preview", instanceId];
  const options = useQuery({
    queryKey,
    queryFn: gateway.load,
    retry: false,
  });
  const allocation = useMutation({
    mutationFn: (input: ReviewAllocationInput) => gateway.allocate(input),
    onSuccess: (result) => {
      setResults((current) => ({ ...current, [result.assessmentId]: result }));
      client.setQueryData<ReviewAssignmentOptions>(queryKey, current => current ? { ...current, assignments: { ...current.assignments, [result.assessmentId]: result.assignments } } : current);
    },
    retry: false,
  });
  const management = useMutation({
    mutationFn: async (input: { action: "UPDATE"; request: ReviewAssignmentDeadlineInput } | { action: "CANCEL"; assessmentId: string; type: "SELF" | "PEER"; expectedVersion: number }): Promise<ReviewAllocationPreview[]> => {
      return input.action === "UPDATE" ? await gateway.updateDeadline(input.request) : gateway.cancel(input.assessmentId, input.type, input.expectedVersion);
    },
    onSuccess: (updated: ReviewAllocationPreview[]) => {
      const assessmentId = updated[0]?.assessmentId;
      if (!assessmentId) return;
      const merge = (items: ReviewAllocationPreview[]) => items.map(item => updated.find(row => row.assignmentId === item.assignmentId) ?? item);
      client.setQueryData<ReviewAssignmentOptions>(queryKey, current => current ? { ...current, assignments: { ...current.assignments, [assessmentId]: merge(current.assignments[assessmentId] ?? []) } } : current);
      setResults(current => current[assessmentId] ? { ...current, [assessmentId]: { ...current[assessmentId], assignments: merge(current[assessmentId].assignments) } } : current);
    },
    retry: false,
  });
  return { options, allocation, results, management };
}
