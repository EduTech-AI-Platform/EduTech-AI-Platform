import axiosInstance from "@/shared/api/axios";
import { createBaseApiService } from "@/shared/api/base-service.api";
import type { PageResponse } from "@/shared/types/common/pageable";
import type {
  TopicAssessmentDTO,
  TopicAssessmentRequestDTO,
  AssessmentTypeOption,
} from "../types/topic-assessment.types";

const baseTopicAssessmentService = createBaseApiService<TopicAssessmentDTO>({
  path: "/v1/topic-assessments",
});

export const topicAssessmentApi = {
  ...baseTopicAssessmentService,

  /**
   * Get paginated assessments
   */
  getPage: async (
    pagination: { page?: number; size?: number; sort?: string },
    search?: string,
    filter?: any,
  ): Promise<PageResponse<TopicAssessmentDTO>> => {
    return baseTopicAssessmentService.getPage(pagination, search, filter);
  },

  /**
   * Get assessment by ID
   */
  getById: async (id: string): Promise<TopicAssessmentDTO> => {
    return baseTopicAssessmentService.getById(id);
  },

  /**
   * Get all assessments for a topic ordered by orderNo
   */
  getByTopicId: async (topicId: number | string): Promise<TopicAssessmentDTO[]> => {
    const response = await axiosInstance.get<TopicAssessmentDTO[]>(
      `/v1/topic-assessments/by-topic/${topicId}`,
    );
    return response.data || [];
  },

  /**
   * Get total weight percent for a topic
   */
  getTotalWeight: async (topicId: number | string): Promise<number> => {
    const response = await axiosInstance.get<number>(
      `/v1/topic-assessments/by-topic/${topicId}/total-weight`,
    );
    return typeof response.data === "number" ? response.data : 0;
  },

  /**
   * Save or update complete assessment scheme for a topic
   */
  saveAssessmentScheme: async (
    topicId: number | string,
    components: TopicAssessmentRequestDTO[],
  ): Promise<TopicAssessmentDTO[]> => {
    const response = await axiosInstance.put<TopicAssessmentDTO[]>(
      `/v1/topic-assessments/by-topic/${topicId}`,
      components,
    );
    return response.data || [];
  },

  /**
   * Create assessment
   */
  createAssessment: async (
    payload: TopicAssessmentRequestDTO,
  ): Promise<TopicAssessmentDTO> => {
    const response = await axiosInstance.post<TopicAssessmentDTO>(
      "/v1/topic-assessments",
      payload,
    );
    return response.data;
  },

  /**
   * Update assessment
   */
  updateAssessment: async (
    id: number | string,
    payload: TopicAssessmentRequestDTO,
  ): Promise<TopicAssessmentDTO> => {
    const response = await axiosInstance.put<TopicAssessmentDTO>(
      `/v1/topic-assessments/${id}`,
      payload,
    );
    return response.data;
  },

  /**
   * Delete assessment
   */
  deleteAssessment: async (id: number | string): Promise<void> => {
    await axiosInstance.delete(`/v1/topic-assessments/${id}`);
  },

  /**
   * Get assessment types
   */
  getAssessmentTypes: async (): Promise<AssessmentTypeOption[]> => {
    const response = await axiosInstance.get<any>("/v1/assessment-types", {
      params: { size: 100 },
    });
    if (response.data && Array.isArray(response.data.content)) {
      return response.data.content;
    }
    if (Array.isArray(response.data)) {
      return response.data;
    }
    return [];
  },
};

