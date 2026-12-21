import { createInterviewHttpGateway } from "@/features/interview/api/interview_http.api";
import axios, { type AxiosInstance } from "axios";
import axiosInstance from "@/shared/api/axios";
import type {
    AttachedInterviewRubric,
    AiUsage,
    Dictation,
    Credit,
    CreditBalance,
    CandidateInterview,
    CreateInterviewRequest,
    AiKeyInput,
    AiKeyStatus,
    AiModelOption,
    AiSettings,
    GeminiKeyStatus,
    InterviewApi,
    InterviewPage,
    InterviewReport,
    InterviewSession,
    InterviewSummary,
    Invitation,
    InvitationAccepted,
    InvitationSummary,
    Recipient,
} from "../types/interview.types";
import { GENERIC_ERROR_MESSAGE, HTTP, InterviewApiError, statusOf } from "./interview.errors";

const API_BASE_URL = import.meta.env.VITE_API_URL || "/api";
const INTERVIEWS = "/v1/interviews";
const LIST_PAGE_SIZE = 20;
const RECORDING_FILE_NAME = "answer.wav";
const MEDIA_PART_FILE_NAME = "part.bin";
const KEY_PATH = "/v1/interviewer-settings/gemini-key";

const publicClient: AxiosInstance = axios.create({ baseURL: API_BASE_URL });

function toApiError(error: unknown): InterviewApiError {
    if (axios.isAxiosError(error)) {
        const message = typeof error.response?.data?.message === "string" ? error.response.data.message : GENERIC_ERROR_MESSAGE;
        return new InterviewApiError(error.response?.status ?? 0, message, error.response?.headers?.["x-interview-capacity"] === "concurrent");
    }
    return new InterviewApiError(0, GENERIC_ERROR_MESSAGE);
}

async function call<T>(request: Promise<{ data: T }>): Promise<T> {
    try {
        return (await request).data;
    } catch (error) {
        throw toApiError(error);
    }
}

const withToken = (token: string) => ({ token });

type ServerSession = Omit<InterviewSession, "candidateName"> & { contactName?: string | null };

interface ServerPage {
    content: ServerSession[];
    number: number;
    size: number;
    totalElements: number;
    totalPages: number;
}

const toSession = (session: ServerSession): InterviewSession => {
    const { contactName, ...rest } = session;
    return { ...rest, candidateName: contactName ?? null };
};

const toSummary = (session: ServerSession): InterviewSummary => {
    const { id, departmentId, candidate, position, questionCount, status, createdAt, endedAt } = toSession(session);
    return { id, departmentId, candidate, position, questionCount, status, createdAt, endedAt, candidateName: session.contactName ?? null };
};

const sessionCall = async (request: Promise<{ data: ServerSession }>): Promise<InterviewSession> => toSession(await call(request));

const AI_SETTINGS_PATH = "/v1/interviewer-settings/ai";
const AI_MODELS_PATH = `${INTERVIEWS}/ai-models`;

export const httpInterviewApi: InterviewApi = {
    getAiSettings: () => call<AiSettings>(axiosInstance.get(AI_SETTINGS_PATH)),
    getCredit: () => call<Credit>(axiosInstance.get(`${AI_SETTINGS_PATH}/credits`)),
    pendingVideo: () => call(axiosInstance.get(`${AI_SETTINGS_PATH}/credits/pending-video`)),
    reconcileVideo: async (leaseId, seconds, note) => {
        await call(axiosInstance.post(`${AI_SETTINGS_PATH}/credits/pending-video/${encodeURIComponent(leaseId)}/reconcile`, { seconds, note }));
    },
    getQuota: () => call(axiosInstance.get(`${AI_SETTINGS_PATH}/quotas`)),
    getUserQuota: (userId) => call(axiosInstance.get(`${AI_SETTINGS_PATH}/quotas/${userId}`)),
    updateUserQuota: (userId, config) => call(axiosInstance.put(`${AI_SETTINGS_PATH}/quotas/${userId}`, config)),
    grantQuota: (userId, additionalInterviews, note) => call(axiosInstance.post(`${AI_SETTINGS_PATH}/quotas/${userId}/grants`, { additionalInterviews, note })),
    listCredits: () => call<CreditBalance[]>(axiosInstance.get(`${AI_SETTINGS_PATH}/credits/all`)),
    grantCredit: (userId, amountUsd, note) => call<Credit>(axiosInstance.post(`${AI_SETTINGS_PATH}/credits/${userId}`, { amountUsd, note })),
    saveAiSettings: (keySource, modelId) => call<AiSettings>(axiosInstance.put(AI_SETTINGS_PATH, { keySource, modelId })),
    listAiModels: () => call<AiModelOption[]>(axiosInstance.get(AI_MODELS_PATH)),
    saveOwnKey: (provider, input: AiKeyInput) => call<AiKeyStatus>(axiosInstance.put(`${AI_SETTINGS_PATH}/keys/${provider}`, input)),
    deleteOwnKey: async (provider) => {
        await call(axiosInstance.delete(`${AI_SETTINGS_PATH}/keys/${provider}`));
    },
    saveSystemKey: (provider, input: AiKeyInput) => call<AiKeyStatus>(axiosInstance.put(`${AI_SETTINGS_PATH}/system-keys/${provider}`, input)),
    deleteSystemKey: async (provider) => {
        await call(axiosInstance.delete(`${AI_SETTINGS_PATH}/system-keys/${provider}`));
    },
    getKeyStatus: () => call<GeminiKeyStatus>(axiosInstance.get(KEY_PATH)),
    saveKey: (apiKey) => call<GeminiKeyStatus>(axiosInstance.put(KEY_PATH, { apiKey })),
    deleteKey: async () => {
        await call(axiosInstance.delete(KEY_PATH));
    },
    listInterviews: async (page): Promise<InterviewPage> => {
        const found = await call<ServerPage>(axiosInstance.get(INTERVIEWS, { params: { page, size: LIST_PAGE_SIZE } }));
        return {
            items: found.content.map(toSummary),
            page: found.number,
            size: found.size,
            totalItems: found.totalElements,
            totalPages: found.totalPages,
        };
    },
    listInterviewRubrics: () => createInterviewHttpGateway().listInterviewRubrics(),
    getInterviewRubric: async (id) => {
        try { return await call<AttachedInterviewRubric>(axiosInstance.get(`${INTERVIEWS}/${id}/rubric`)); }
        catch (error) { if (statusOf(error) === HTTP.notFound) return null; throw error; }
    },
    attachInterviewRubric: (id, rubricId) => call<AttachedInterviewRubric>(axiosInstance.put(`${INTERVIEWS}/${id}/rubric`, { rubricId })),
    createInterview: (request: CreateInterviewRequest) => sessionCall(axiosInstance.post(INTERVIEWS, request)),
    getInterview: (id) => sessionCall(axiosInstance.get(`${INTERVIEWS}/${id}`)),
    listInvitations: (id) => call<Invitation[]>(axiosInstance.get(`${INTERVIEWS}/${id}/invitations`)),
    resendInvitation: (id, recipient: Recipient) => call<Invitation>(axiosInstance.post(`${INTERVIEWS}/${id}/invitations`, recipient)),
    cancelInterview: (id, reason) => sessionCall(axiosInstance.post(`${INTERVIEWS}/${id}/cancel`, { reason })),
    getReport: (id) => call<InterviewReport>(axiosInstance.get(`${INTERVIEWS}/${id}/report`)),
    getAiUsage: (id) => call<AiUsage>(axiosInstance.get(`${INTERVIEWS}/${id}/ai-usage`)),
    approveReport: (id) => call<InterviewReport>(axiosInstance.post(`${INTERVIEWS}/${id}/approve`)),
    rejectReport: (id, reason) => call<InterviewReport>(axiosInstance.post(`${INTERVIEWS}/${id}/reject`, { reason })),
    deleteRecording: async (id) => {
        await call<void>(axiosInstance.delete(`${INTERVIEWS}/${id}/recording`));
    },
    reopenReport: (id) => call<InterviewReport>(axiosInstance.post(`${INTERVIEWS}/${id}/reopen`)),
    retryReport: (id) => sessionCall(axiosInstance.post(`${INTERVIEWS}/${id}/report/retry`)),
    previewInvitation: (token) => call<InvitationSummary>(publicClient.post(`${INTERVIEWS}/invitations/preview`, withToken(token))),
    acceptInvitation: (token) => call<InvitationAccepted>(publicClient.post(`${INTERVIEWS}/invitations/accept`, withToken(token))),
    candidatePlayed: (token, number) => call<{ endsAt: string | null }>(
        publicClient.post(`${INTERVIEWS}/candidate/session?played=${number}`, withToken(token))),
    candidateAvailability: (accessToken) => call<{ ready: boolean; remainingSeconds: number | null; operation: string | null }>(
        publicClient.post(`${INTERVIEWS}/candidate/session?availability=true`, withToken(accessToken), { timeout: 8000 })),
    candidateView: (accessToken) => call<CandidateInterview>(publicClient.post(`${INTERVIEWS}/candidate/session`, withToken(accessToken))),
    candidateQuestion: (accessToken) => call<CandidateInterview>(publicClient.post(`${INTERVIEWS}/candidate/question`, withToken(accessToken))),
    candidateAnswer: (accessToken, answer, meta) => call<CandidateInterview>(publicClient.post(`${INTERVIEWS}/candidate/answer`, { token: accessToken, answer, ...meta })),
    candidateSpeechStream: async (token) => {
        const response = await fetch(`${API_BASE_URL}${INTERVIEWS}/candidate/speech?stream=true`, {
            method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(withToken(token)),
            cache: "no-store", redirect: "error", signal: AbortSignal.timeout(60000),
        });
        if (!response.ok) throw new InterviewApiError(response.status, GENERIC_ERROR_MESSAGE);
        return response;
    },
    candidateQuestionSpeech: (accessToken) => call<Blob>(publicClient.post(`${INTERVIEWS}/candidate/speech`, withToken(accessToken), { responseType: "blob" })),
    startLive: token => call<{ name: string; receipt: string }>(
        publicClient.post(`${INTERVIEWS}/candidate/transcribe?live=start`, withToken(token), { timeout: 7000 })),
    liveFrame: (token, receipt, sequence, data, end) => call<Dictation>(
        publicClient.post(`${INTERVIEWS}/candidate/transcribe?live=frame`, { token, receipt, sequence, data, end }, { timeout: end ? 20000 : 3500 })),
    completeLive: (token, receipt, seconds, text) => call<Dictation>(
        publicClient.post(`${INTERVIEWS}/candidate/transcribe?live=complete`, { token, receipt, seconds, text }, { timeout: 3000 })),
    candidateTranscribe: async (accessToken, audio) => {
        const form = new FormData();
        form.append("token", accessToken);
        form.append("audio", audio, RECORDING_FILE_NAME);
        return call<Dictation>(publicClient.post(`${INTERVIEWS}/candidate/transcribe`, form));
    },
    candidateConsent: (accessToken, accepted) => call<CandidateInterview>(publicClient.post(`${INTERVIEWS}/candidate/consent`, { token: accessToken, accepted })),
    candidateMediaStart: async (accessToken, kind, mimeType, recorderId) =>
        (await call<{ nextSequence: number }>(publicClient.post(`${INTERVIEWS}/candidate/media/start`, { token: accessToken, kind, mimeType, recorderId }))).nextSequence,
    candidateMediaChunk: async (accessToken, kind, sequence, data, recorderId) => {
        const form = new FormData();
        form.append("token", accessToken);
        form.append("kind", kind);
        if (recorderId) form.append("recorderId", recorderId);
        form.append("sequence", String(sequence));
        form.append("data", data, MEDIA_PART_FILE_NAME);
        return (await call<{ nextSequence: number }>(publicClient.post(`${INTERVIEWS}/candidate/media/chunk`, form, { timeout: 30000 }))).nextSequence;
    },
    candidateFinish: (accessToken) => call<CandidateInterview>(publicClient.post(`${INTERVIEWS}/candidate/finish`, withToken(accessToken))),
};
