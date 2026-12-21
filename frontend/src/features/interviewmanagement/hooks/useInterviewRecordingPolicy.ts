import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { examPolicyApi } from "@/features/testmanagement/api/exam-policy.api";

export function useInterviewRecordingPolicy(departmentId?: number, initialId: string | null = null) {
    const [policyId, setPolicyId] = useState<string | null>(initialId);
    const policy = useQuery({
        queryKey: ["exam-policies", "detail", policyId],
        queryFn: () => examPolicyApi.getById(policyId!),
        enabled: !!policyId,
        refetchOnWindowFocus: false,
        retry: false,
    });
    const version = policy.data?.configuration;
    const eligible = !!version && policy.data?.targetType === "INTERVIEW"
        && policy.data.isActive && policy.data.status === "ACTIVE"
        && String(policy.data.departmentId) === String(departmentId);
    return {
        policyId,
        onChange: setPolicyId,
        loading: policy.isFetching,
        version: eligible && !policy.isError ? version : null,
        ready: policyId === null || !!(eligible && !policy.isError && !policy.isFetching),
        request: policyId && eligible && version
            ? { policyVersionId: version.id, expectedPolicyVersion: version.version }
            : {},
    };
}
