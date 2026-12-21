import { assessmentApi } from "@/features/testmanagement/api/assessment.api";
import { useQuery } from "@tanstack/react-query";

export function useAssessment(id?: string) {
  return useQuery({
    queryKey: ["assessment", "take", id],
    queryFn: () => assessmentApi.getById(id as string),
    enabled: Boolean(id),
    retry: false,
  });
}
