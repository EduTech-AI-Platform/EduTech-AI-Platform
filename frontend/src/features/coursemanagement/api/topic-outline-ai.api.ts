import axiosInstance from "@/shared/api/axios";
import type {
  TopicOutlinePreviewRequest,
  TopicOutlinePreviewResponse,
  TopicOutlineApplyRequest,
  TopicOutlineApplyResponse,
} from "../types/topic-outline-ai.types";

export const topicOutlineAiApi = {
  preview: async (
    topicId: number,
    request: TopicOutlinePreviewRequest,
    signal?: AbortSignal,
  ): Promise<TopicOutlinePreviewResponse> => {
    const response = await axiosInstance.post<TopicOutlinePreviewResponse>(
      `/v1/topics/${topicId}/outline/preview`,
      request,
      {
        signal,
        timeout: 90000,
      },
    );
    return response.data;
  },

  apply: async (
    topicId: number,
    request: TopicOutlineApplyRequest,
  ): Promise<TopicOutlineApplyResponse> => {
    const response = await axiosInstance.post<TopicOutlineApplyResponse>(
      `/v1/topics/${topicId}/outline/apply`,
      request,
    );
    return response.data;
  },
};

