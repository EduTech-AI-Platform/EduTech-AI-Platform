import { useQuery } from "@tanstack/react-query";
import { examPolicyApi } from "../api/exam-policy.api";

export function usePolicyRuleCatalog() {
  return useQuery({
    queryKey: ["policy-rule-catalog"],
    queryFn: examPolicyApi.getRuleCatalog,
    refetchOnWindowFocus: false,
    retry: false,
  });
}
