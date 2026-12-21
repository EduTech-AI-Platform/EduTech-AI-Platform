import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { demoControls } from "../api/demo/interview.demo.api";
import { interviewApi } from "../api/interview.api";
import { messageOf } from "../api/interview.errors";
import { LIVE_STATUSES, POLL_INTERVAL_MS } from "../constants/interview.constants";
import type {
    AiKeyInput,
    AiProviderCode,
    CreateInterviewRequest,
    InterviewStatus,
    KeySource,
    Recipient,
} from "../types/interview.types";

export const interviewKeys = {
    all: ["interviews"] as const,
    key: ["interviews", "gemini-key"] as const,
    aiSettings: ["interviews", "ai-settings"] as const,
    aiModels: ["interviews", "ai-models"] as const,
    credit: ["interviews", "credit"] as const,
    credits: ["interviews", "credits"] as const,
    list: ["interviews", "list"] as const,
    detail: (id: string) => ["interviews", "detail", id] as const,
    report: (id: string) => ["interviews", "report", id] as const,
    invitations: (id: string) => ["interviews", "invitations", id] as const,
    aiUsage: (id: string) => ["interviews", "ai-usage", id] as const,
};

const WATCHED_STATUSES: readonly InterviewStatus[] = [...LIVE_STATUSES, "REPORTING"];

export function useAiSettings() {
    return useQuery({ queryKey: interviewKeys.aiSettings, queryFn: () => interviewApi.getAiSettings() });
}

export function useCredit() {
    return useQuery({ queryKey: interviewKeys.credit, queryFn: () => interviewApi.getCredit() });
}

export function useQuota() {
    return useQuery({ queryKey: ["interviews", "quota", "self"], queryFn: () => interviewApi.getQuota(), retry: false });
}

export function useAllCredits(enabled: boolean) {
    return useQuery({ queryKey: interviewKeys.credits, queryFn: () => interviewApi.listCredits(), enabled });
}

export function useGrantCredit() {
    return useRefreshing(
        (input: { userId: number; amountUsd: number; note: string }) => interviewApi.grantCredit(input.userId, input.amountUsd, input.note),
        "The credit was saved",
    );
}

export function useAiModels() {
    return useQuery({ queryKey: interviewKeys.aiModels, queryFn: () => interviewApi.listAiModels() });
}

export function useKeyStatus() {
    return useQuery({ queryKey: interviewKeys.key, queryFn: () => interviewApi.getKeyStatus() });
}

export function useInterviewList(page: number) {
    return useQuery({
        queryKey: [...interviewKeys.list, page] as const,
        queryFn: () => interviewApi.listInterviews(page),
        refetchInterval: POLL_INTERVAL_MS,
        placeholderData: keepPreviousData,
    });
}

export function useInterview(id: string) {
    return useQuery({
        queryKey: interviewKeys.detail(id),
        queryFn: () => interviewApi.getInterview(id),
        refetchInterval: (query) =>
            query.state.data && WATCHED_STATUSES.includes(query.state.data.status) ? POLL_INTERVAL_MS : false,
    });
}

export function useReport(id: string, status: InterviewStatus | undefined) {
    return useQuery({
        queryKey: [...interviewKeys.report(id), status],
        queryFn: () => interviewApi.getReport(id),
        enabled: status !== undefined,
    });
}

export function useAiUsage(id: string, status: InterviewStatus | undefined) {
    return useQuery({
        queryKey: [...interviewKeys.aiUsage(id), status],
        queryFn: () => interviewApi.getAiUsage(id),
        enabled: status !== undefined,
        refetchInterval: status !== undefined && WATCHED_STATUSES.includes(status) ? POLL_INTERVAL_MS : false,
    });
}

export function useInvitations(id: string, status: InterviewStatus | undefined) {
    return useQuery({
        queryKey: [...interviewKeys.invitations(id), status],
        queryFn: () => interviewApi.listInvitations(id),
        enabled: status !== undefined,
    });
}

function useRefreshing<TInput, TResult>(action: (input: TInput) => Promise<TResult>, success: string) {
    const client = useQueryClient();
    return useMutation({
        mutationFn: action,
        onSuccess: () => {
            toast.success(success);
            return client.invalidateQueries({ queryKey: interviewKeys.all });
        },
        onError: (error) => toast.error(messageOf(error)),
    });
}

export function useSaveKey() {
    return useRefreshing((apiKey: string) => interviewApi.saveKey(apiKey), "Your Gemini key was saved");
}

export function useDeleteKey() {
    return useRefreshing<void, void>(() => interviewApi.deleteKey(), "Your Gemini key was removed");
}

export function useSaveAiSettings() {
    return useRefreshing(
        (input: { keySource: KeySource; modelId: string | null }) => interviewApi.saveAiSettings(input.keySource, input.modelId),
        "Your AI settings were saved",
    );
}

export function useSaveOwnKey() {
    return useRefreshing(
        (input: { provider: AiProviderCode } & AiKeyInput) => interviewApi.saveOwnKey(input.provider, { apiKey: input.apiKey, baseUrl: input.baseUrl, voiceId: input.voiceId }),
        "Your key was saved",
    );
}

export function useDeleteOwnKey() {
    return useRefreshing<AiProviderCode, void>((provider) => interviewApi.deleteOwnKey(provider), "Your key was removed");
}

export function useSaveSystemKey() {
    return useRefreshing(
        (input: { provider: AiProviderCode } & AiKeyInput) => interviewApi.saveSystemKey(input.provider, { apiKey: input.apiKey, baseUrl: input.baseUrl, voiceId: input.voiceId }),
        "The system key was saved",
    );
}

export function useDeleteSystemKey() {
    return useRefreshing<AiProviderCode, void>((provider) => interviewApi.deleteSystemKey(provider), "The system key was removed");
}

export function useCreateInterview() {
    return useRefreshing((request: CreateInterviewRequest) => interviewApi.createInterview(request), "Invitation queued");
}

export function useResendInvitation(id: string) {
    return useRefreshing((recipient: Recipient) => interviewApi.resendInvitation(id, recipient), "A new invitation was queued");
}

export function useCancelInterview(id: string) {
    return useRefreshing((reason: string | null) => interviewApi.cancelInterview(id, reason), "Interview cancelled");
}

export function useApproveReport(id: string) {
    return useRefreshing<void, unknown>(() => interviewApi.approveReport(id), "The report was approved");
}

export function useRejectReport(id: string) {
    return useRefreshing((reason: string) => interviewApi.rejectReport(id, reason), "The report was rejected");
}

export function useReopenReport(id: string) {
    return useRefreshing<void, unknown>(() => interviewApi.reopenReport(id), "The report was reopened for review");
}

export function useDeleteRecording(id: string) {
    return useRefreshing<void, unknown>(() => interviewApi.deleteRecording(id), "The recording was deleted");
}

export function useRetryReport(id: string) {
    return useRefreshing<void, unknown>(() => interviewApi.retryReport(id), "The report was requested again");
}

export function useDemoMailbox() {
    return useQuery({
        queryKey: [...interviewKeys.all, "mailbox"],
        queryFn: async () => demoControls.getMailbox(),
        refetchInterval: POLL_INTERVAL_MS,
    });
}

export function useAiOutage() {
    const client = useQueryClient();
    const outage = useQuery({
        queryKey: [...interviewKeys.all, "ai-outage"],
        queryFn: async () => demoControls.isAiOutage(),
        refetchInterval: POLL_INTERVAL_MS,
    });
    const change = useMutation({
        mutationFn: async (enabled: boolean) => demoControls.setAiOutage(enabled),
        onSuccess: () => client.invalidateQueries({ queryKey: interviewKeys.all }),
    });
    return { enabled: outage.data ?? false, change: change.mutate };
}

export function useInterviewRubricOptions(enabled = true) {
    return useQuery({ queryKey: ["interviews", "rubric-options"], queryFn: () => interviewApi.listInterviewRubrics(), enabled, retry: false });
}
export function useInterviewRubric(id: string, enabled = true) {
    return useQuery({ queryKey: ["interviews", "rubric", id], queryFn: () => interviewApi.getInterviewRubric(id), enabled: !!id && enabled, retry: false });
}
export function useAttachInterviewRubric(id: string) {
    return useRefreshing((rubricId: string) => interviewApi.attachInterviewRubric(id, rubricId), "Interview rubric saved");
}
