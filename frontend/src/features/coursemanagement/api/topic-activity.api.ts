import { createBaseApiService } from "@/shared/api/base-service.api";
import axiosInstance from "@/shared/api/axios";
import type {
  TopicActivityDetailDTO,
  TopicActivityFilterDTO,
  TopicActivityRequestDTO,
  TopicActivitySummaryDTO,
} from "../types/topic-activity.types";

const baseTopicActivityService = createBaseApiService<
  TopicActivitySummaryDTO,
  TopicActivityFilterDTO
>({
  path: "/topic-activities",
});

function toRequest(payload: TopicActivityRequestDTO): TopicActivityRequestDTO {
  return {
    sessionId: payload.sessionId,
    orderNo: payload.orderNo,
    content: payload.content,
    learningObjectives: payload.learningObjectives,
    deliveryTypeId: payload.deliveryTypeId,
    trainingFormatId: payload.trainingFormatId,
    durationMinutes: payload.durationMinutes,
    materialsNote: payload.materialsNote,
    isActive: payload.isActive ?? true,
  };
}

export const topicActivityApi = {
  ...baseTopicActivityService,

  getById: async (id: number | string): Promise<TopicActivityDetailDTO> => {
    const response = await axiosInstance.get<TopicActivityDetailDTO>(
      `/topic-activities/${id}`,
    );
    return response.data;
  },

  createActivity: async (
    payload: TopicActivityRequestDTO,
  ): Promise<TopicActivityDetailDTO> => {
    const response = await axiosInstance.post<TopicActivityDetailDTO>(
      "/topic-activities",
      toRequest(payload),
    );
    return response.data;
  },

  updateActivity: async (
    id: number | string,
    payload: TopicActivityRequestDTO,
  ): Promise<TopicActivityDetailDTO> => {
    const response = await axiosInstance.put<TopicActivityDetailDTO>(
      `/topic-activities/${id}`,
      toRequest(payload),
    );
    return response.data;
  },
};
