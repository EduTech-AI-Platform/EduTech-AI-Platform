import { createBaseApiService } from "@/shared/api/base-service.api";
import axiosInstance from "@/shared/api/axios";
import type { PageResponse, Pagination } from "@/shared/types";
import type {
  TrainingProgramDetailDTO,
  TrainingProgramFilterDTO,
  TrainingProgramRequestDTO,
  TrainingProgramSummaryDTO,
} from "../types/training-program.types";

const baseProgramService = createBaseApiService<TrainingProgramDetailDTO, TrainingProgramFilterDTO>({
  path: "/v1/training-programs",
});

export const trainingProgramApi = {
  ...baseProgramService,

  /**
   * Get training program page from backend
   */
  getPage: async (
    pagination: Pagination,
    search?: string,
    filter?: TrainingProgramFilterDTO,
  ): Promise<PageResponse<TrainingProgramSummaryDTO>> => {
    return baseProgramService.getPage(pagination, search, filter) as Promise<PageResponse<TrainingProgramSummaryDTO>>;
  },

  /**
   * Get training program detail by ID
   */
  getById: async (id: number | string): Promise<TrainingProgramDetailDTO> => {
    return baseProgramService.getById(String(id)) as Promise<TrainingProgramDetailDTO>;
  },

  /**
   * Get programs by status
   */
  getByStatus: async (status: string): Promise<TrainingProgramSummaryDTO[]> => {
    const response = await axiosInstance.get<TrainingProgramSummaryDTO[]>("/v1/training-programs/by-status", {
      params: { status },
    });
    return response.data;
  },

  /**
   * Clone program to create a new version
   */
  cloneProgram: async (id: number | string, newVersion: string): Promise<TrainingProgramDetailDTO> => {
    const response = await axiosInstance.post<TrainingProgramDetailDTO>(
      `/v1/training-programs/${id}/clone`,
      null,
      { params: { newVersion } },
    );
    return response.data;
  },

  /**
   * Change status of a training program
   */
  changeStatus: async (id: number | string, status: string): Promise<TrainingProgramDetailDTO> => {
    const response = await axiosInstance.patch<TrainingProgramDetailDTO>(
      `/v1/training-programs/${id}/status`,
      null,
      { params: { status } },
    );
    return response.data;
  },

  /**
   * Create program with typed payload
   */
  createProgram: async (payload: TrainingProgramRequestDTO): Promise<TrainingProgramDetailDTO> => {
    const finalPayload = {
      ...payload,
      isActive: payload.isActive ?? true,
    };
    const response = await axiosInstance.post<TrainingProgramDetailDTO>("/v1/training-programs", finalPayload);
    return response.data;
  },

  /**
   * Update program with typed payload
   */
  updateProgram: async (id: number | string, payload: TrainingProgramRequestDTO): Promise<TrainingProgramDetailDTO> => {
    const finalPayload = {
      ...payload,
      isActive: payload.isActive ?? true,
    };
    const response = await axiosInstance.put<TrainingProgramDetailDTO>(`/v1/training-programs/${id}`, finalPayload);
    return response.data;
  },
};
