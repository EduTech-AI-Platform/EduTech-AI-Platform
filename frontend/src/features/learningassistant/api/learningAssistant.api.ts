import axios from "axios";
import axiosInstance from "@/shared/api/axios";
import type {
  AttemptInsightsResponse,
  ChatQuickAction,
  ChatSessionDetail,
  ChatSessionSummary,
  LatestInsightsResponse,
  SendMessageResponse,
  SkillMappingDto,
} from "../types/learningAssistant";

export async function listChatSessions(): Promise<ChatSessionSummary[]> {
  const { data } = await axiosInstance.get<ChatSessionSummary[]>("/v1/assistant/sessions");
  return data;
}

export async function createChatSession(title?: string): Promise<ChatSessionSummary> {
  const { data } = await axiosInstance.post<ChatSessionSummary>("/v1/assistant/sessions", {
    title: title ?? null,
  });
  return data;
}

export async function getChatSession(sessionId: string): Promise<ChatSessionDetail> {
  const { data } = await axiosInstance.get<ChatSessionDetail>(
    `/v1/assistant/sessions/${encodeURIComponent(sessionId)}`,
  );
  return data;
}

export async function sendChatMessage(
  sessionId: string,
  content: string,
  action?: ChatQuickAction,
): Promise<SendMessageResponse> {
  const { data } = await axiosInstance.post<SendMessageResponse>(
    `/v1/assistant/sessions/${encodeURIComponent(sessionId)}/messages`,
    { content, action: action ?? null },
  );
  return data;
}

export async function getLatestInsights(): Promise<LatestInsightsResponse> {
  const { data } = await axiosInstance.get<LatestInsightsResponse>(
    "/v1/assistant/me/latest-insights",
  );
  return data;
}

export async function getAttemptInsights(
  attemptId: string,
): Promise<AttemptInsightsResponse | null> {
  try {
    const { data } = await axiosInstance.get<AttemptInsightsResponse>(
      `/v1/workers/me/attempts/${encodeURIComponent(attemptId)}/insights`,
    );
    return data;
  } catch (err) {
    if (axios.isAxiosError(err) && err.response?.status === 404) {
      return null;
    }
    throw err;
  }
}

export async function listAdminSkillMappings(params?: {
  status?: string;
  sourceSystem?: string;
}): Promise<SkillMappingDto[]> {
  const { data } = await axiosInstance.get<SkillMappingDto[]>(
    "/v1/workers/admin/skill-mappings",
    { params },
  );
  return data;
}

export async function reviewAdminSkillMapping(
  mappingId: string,
  decision: "APPROVE" | "REJECT",
  overrideSkillId?: number,
): Promise<SkillMappingDto> {
  const { data } = await axiosInstance.post<SkillMappingDto>(
    `/v1/workers/admin/skill-mappings/${encodeURIComponent(mappingId)}/review`,
    { decision, overrideSkillId: overrideSkillId ?? null },
  );
  return data;
}

export async function triggerAdminMappingSuggestions(
  limit = 20,
): Promise<{ updatedCount: number }> {
  const { data } = await axiosInstance.post<{ updatedCount: number }>(
    "/v1/workers/admin/skill-mappings/suggest",
    null,
    { params: { limit } },
  );
  return data;
}
