import { useInfiniteQuery } from "@tanstack/react-query";
import { examPolicyApi } from "@/features/testmanagement/api/exam-policy.api";
import type { PolicyVersion } from "@/features/testmanagement/types/exam-policy";

interface Props {
    departmentId: number;
    policyId: string | null;
    onChange: (id: string | null) => void;
    loading: boolean;
    version?: PolicyVersion | null;
}

export function InterviewRecordingPolicy({ departmentId, policyId, onChange, loading, version }: Props) {
    const policies = useInfiniteQuery({
        queryKey: ["exam-policies", "interview", departmentId],
        initialPageParam: 0,
        queryFn: ({ pageParam }) => examPolicyApi.getAll({ targetType: "INTERVIEW", departmentId, page: pageParam, size: 25, sort: "name,asc" }),
        getNextPageParam: (last, pages) => last && pages.length < (last.totalPages ?? 0) ? pages.length : undefined,
        enabled: policyId !== null && Number.isFinite(departmentId) && departmentId > 0,
        retry: false,
        refetchOnWindowFocus: false,
    });
    const options = policies.data?.pages.flatMap(page => page?.content ?? []).filter(item =>
        item.targetType === "INTERVIEW" && item.isActive && item.status === "ACTIVE" && String(item.departmentId) === String(departmentId));
    const config = version?.rules.find(rule => rule.type === "INTERVIEW_RECORDING")?.config;
    const hasAgreement = version?.rules.some(rule => rule.type === "CANDIDATE_AGREEMENT");
    const result = typeof config?.resultPolicy === "object" && !Array.isArray(config.resultPolicy) ? config.resultPolicy : null;
    const retention = result?.retentionDays ?? 21;
    const tracks = [config?.saveAudioRecording && "Audio", config?.saveVideoRecording && "Video"].filter(Boolean);
    return (
        <div className="space-y-1.5 text-sm">
            <div className="flex flex-wrap items-center justify-between gap-2">
                <label htmlFor="recording-policy" className="font-medium">Interview policy</label>
                <a className="text-xs text-primary underline" target="_blank" rel="noopener noreferrer"
                    href={policyId ? `/interview-policies/${policyId}?view=summary` : "/interview-policies"}>
                    {policyId ? "View policy" : "Browse policies"}
                </a>
            </div>
            <select id="recording-policy" className="block h-9 w-full rounded-md border bg-background px-3"
                value={policyId ?? "default"} onChange={event => onChange(event.target.value === "default" ? null : event.target.value)}>
                <option value="default">Default — audio and video, interviewer only</option>
                <option value="">Choose a department policy…</option>
                {policyId && !options?.some(item => item.id === policyId) && (
                    <option value={policyId}>{version ? "Template policy" : "Checking policy…"}</option>
                )}
                {options?.map(item => <option key={item.id} value={item.id}>{item.name}</option>)}
            </select>
            {policyId !== null && <div className="flex flex-wrap gap-2">
                {policies.isFetching && <span role="status">Loading policies…</span>}
                {policies.isError && <button type="button" className="underline" onClick={() => void policies.refetch()}>Could not load policies. Retry</button>}
                {!policies.isFetching && !policies.isError && options?.length === 0 && <span>No active policies in this department.</span>}
                {policies.hasNextPage && <button type="button" className="underline" disabled={policies.isFetching} onClick={() => void policies.fetchNextPage()}>Load more policies</button>}
                {policyId && loading && <span role="status">Checking interview policy…</span>}
                {policyId && !loading && !version && <span role="alert" className="text-destructive">Choose an active Interview policy in this department.</span>}
            </div>}
            {(version || policyId === null) && <p className="text-xs text-muted-foreground">
                {version && (tracks.length ? tracks.join(" + ") + " · " : "No recording")}
                {(policyId === null || tracks.length > 0) && (config?.allowCandidateReplay === true
                    ? `Candidate replay for ${result?.replayDays ?? 7} days · Interviewer review for up to ${retention} days`
                    : `Interviewer review for up to ${retention} days · No candidate replay`)}
                {result && <span className="block">{result.delivery === "DISABLED" ? "Results are private" :
                    `${result.delivery === "MANUAL" ? "Send manually" : "Send after approval"} · Result link valid for ${result.linkDays} days`}</span>}
                {version && ` · Revision ${version.revisionNumber}`}
                {hasAgreement && " · Candidate agreement required"}
                {version?.state === "DRAFT" && " · Sending the invitation seals this policy version."}
            </p>}
        </div>
    );
}
