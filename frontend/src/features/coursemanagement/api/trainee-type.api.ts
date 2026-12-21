import { createBaseApiService } from "@/shared/api/base-service.api";
import axiosInstance from "@/shared/api/axios";
import type {
  TraineeTypeDetailDTO,
  TraineeTypeFilterDTO,
  TraineeTypeRequestDTO,
  TraineeTypeSummaryDTO,
} from "../types/trainee-type.types";

const baseTraineeTypeService = createBaseApiService<
  TraineeTypeSummaryDTO,
  TraineeTypeFilterDTO
>({
  path: "/v1/trainee-types",
});

export const traineeTypeApi = {
  ...baseTraineeTypeService,

  getById: async (id: number | string): Promise<TraineeTypeDetailDTO> => {
    const response = await axiosInstance.get<TraineeTypeDetailDTO>(
      `/v1/trainee-types/${id}`,
    );
    return response.data;
  },

  createTraineeType: async (
    payload: TraineeTypeRequestDTO,
  ): Promise<TraineeTypeDetailDTO> => {
    const response = await axiosInstance.post<TraineeTypeDetailDTO>(
      "/v1/trainee-types",
      payload,
    );
    return response.data;
  },

  updateTraineeType: async (
    id: number | string,
    payload: TraineeTypeRequestDTO,
  ): Promise<TraineeTypeDetailDTO> => {
    const response = await axiosInstance.put<TraineeTypeDetailDTO>(
      `/v1/trainee-types/${id}`,
      payload,
    );
    return response.data;
  },
};
