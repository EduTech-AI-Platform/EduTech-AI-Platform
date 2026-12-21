import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { getAssignedReviewsPreviewSession } from "../api/assigned_reviews_preview.api";
import type { AssignedReviewsPreviewGateway } from "../types/assigned_review";

export function useAssignedReviews(providedGateway?: AssignedReviewsPreviewGateway) {
  const [gateway] = useState(() => providedGateway ?? getAssignedReviewsPreviewSession());
  const [instanceId] = useState(() => crypto.randomUUID());
  return useQuery({ queryKey: ["assigned-reviews-preview", instanceId], queryFn: gateway.load, retry: false });
}
