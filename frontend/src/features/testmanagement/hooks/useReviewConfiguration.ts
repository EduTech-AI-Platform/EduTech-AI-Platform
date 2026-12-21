import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import type { ReviewAssignmentOptions, ReviewConfigurationSource } from "../types/peer_review";

/** Fetch selection data only while a creation dialog is mounted; preview gateways already supply it. */
export function useReviewConfiguration(initial: ReviewAssignmentOptions, source: ReviewConfigurationSource | undefined, selection: string) {
  const [key] = useState(() => crypto.randomUUID());
  const catalog = useQuery({
    queryKey: ["review-creation-config", key, "catalog"],
    queryFn: () => source ? source.loadCatalog() : Promise.resolve(initial),
    enabled: !!source, retry: false,
  });
  const available = source ? catalog.data ?? initial : initial;
  const assessmentId = available.assessments.some(item => item.id === selection)
    ? selection : available.assessments[0]?.id ?? "";
  const detail = useQuery({
    queryKey: ["review-creation-config", key, assessmentId],
    queryFn: () => source ? source.loadAssessment(assessmentId) : Promise.resolve(initial),
    enabled: !!source && !!assessmentId, retry: false,
  });
  const pending = !!source && (catalog.isFetching || (!!assessmentId && detail.isFetching));
  const error = source ? catalog.error ?? detail.error : undefined;
  const ready = !source || (!!catalog.data && !!detail.data && !pending && !error);
  const options: ReviewAssignmentOptions = !source ? initial : {
    assessments: available.assessments.map(item => detail.data?.assessments.find(candidate => candidate.id === item.id) ?? item),
    rubrics: [...new Map([...initial.rubrics, ...(detail.data?.rubrics ?? [])].map(item => [item.id, item])).values()],
    assignments: { ...initial.assignments, ...detail.data?.assignments },
  };
  return {
    options, assessmentId, pending, error, ready,
    retry: () => { if (catalog.isError) void catalog.refetch(); else void detail.refetch(); },
  };
}
