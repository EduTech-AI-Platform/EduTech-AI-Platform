import { createBaseApiService } from "@/shared/api/base-service.api";
import axiosInstance from "@/shared/api/axios";
import type { PageResponse, Pagination } from "@/shared/types";
import type { TopicDetailDTO, TopicFilterDTO, TopicImportResponseDTO, TopicRequestDTO, TopicSummaryDTO } from "../types/topic.types";

const baseTopicService = createBaseApiService<TopicDetailDTO, TopicFilterDTO>({
  path: "/v1/topics",
});

export const topicApi = {
  ...baseTopicService,

  /**
   * Overridden getPage called by AutoCrudPage / ProTable:
   * Defaults sort to updatedAt DESC, id DESC so newly created or updated topics appear at the top
   */
  getPage: async (
    pagination: Pagination,
    search?: string,
    filter?: TopicFilterDTO,
  ): Promise<PageResponse<TopicSummaryDTO>> => {
    const hasExplicitSort =
      pagination?.sort &&
      (Array.isArray(pagination.sort)
        ? pagination.sort.length > 0
        : Boolean(pagination.sort));

    const effectiveSort = hasExplicitSort
      ? pagination.sort
      : ["updatedAt,desc", "id,desc"];

    const effectivePagination: Pagination = {
      ...pagination,
      sort: effectiveSort,
    };

    return baseTopicService.getPage(effectivePagination, search, filter) as Promise<PageResponse<TopicSummaryDTO>>;
  },

  /**
   * Get topics by status
   */
  getByStatus: async (status: string): Promise<TopicSummaryDTO[]> => {
    const response = await axiosInstance.get<TopicSummaryDTO[]>("/v1/topics/by-status", {
      params: { status },
    });
    return response.data;
  },

  /**
   * Change status of a topic
   */
  changeStatus: async (id: number | string, status: string): Promise<TopicDetailDTO> => {
    const response = await axiosInstance.patch<TopicDetailDTO>(`/v1/topics/${id}/status`, null, {
      params: { status },
    });
    return response.data;
  },

  /**
   * Clone an existing topic to create a new version in DRAFT status
   */
  cloneTopic: async (id: number | string, newVersion: string): Promise<TopicDetailDTO> => {
    const response = await axiosInstance.post<TopicDetailDTO>(`/v1/topics/${id}/clone`, null, {
      params: { newVersion },
    });
    return response.data;
  },

  /**
   * Create topic with typed payload
   */
  createTopic: async (payload: TopicRequestDTO): Promise<TopicDetailDTO> => {
    const response = await axiosInstance.post<TopicDetailDTO>("/v1/topics", payload);
    return response.data;
  },

  /**
   * Update topic with typed payload
   */
  updateTopic: async (id: number | string, payload: TopicRequestDTO): Promise<TopicDetailDTO> => {
    const response = await axiosInstance.put<TopicDetailDTO>(`/v1/topics/${id}`, payload);
    return response.data;
  },

  /**
   * Export topic syllabus to multi-sheet Excel (.xlsx) matching FAMS template
   */
  exportSyllabus: async (id: number | string): Promise<Blob> => {
    const response = await axiosInstance.get<Blob>(`/v1/topics/${id}/export-syllabus`, {
      responseType: "blob",
    });
    return response.data;
  },

  /**
   * Import topic syllabus from multi-sheet Excel (.xlsx) matching FAMS template
   */
  importSyllabus: async (file: File, overwrite: boolean = false): Promise<TopicImportResponseDTO> => {
    const formData = new FormData();
    formData.append("file", file);
    formData.append("overwrite", String(overwrite));
    const response = await axiosInstance.post<TopicImportResponseDTO>("/v1/topics/import-syllabus", formData, {
      headers: {
        "Content-Type": "multipart/form-data",
      },
    });
    return response.data;
  },
};
