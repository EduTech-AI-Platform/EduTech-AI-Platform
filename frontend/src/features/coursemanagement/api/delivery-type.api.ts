import { createBaseApiService } from "@/shared/api/base-service.api";
import axiosInstance from "@/shared/api/axios";
import type {
  DeliveryTypeDetailDTO,
  DeliveryTypeFilterDTO,
  DeliveryTypeRequestDTO,
  DeliveryTypeSummaryDTO,
} from "../types/delivery-type.types";

const baseDeliveryTypeService = createBaseApiService<
  DeliveryTypeSummaryDTO,
  DeliveryTypeFilterDTO
>({
  path: "/v1/delivery-types",
});

export const deliveryTypeApi = {
  ...baseDeliveryTypeService,

  getById: async (id: number | string): Promise<DeliveryTypeDetailDTO> => {
    const response = await axiosInstance.get<DeliveryTypeDetailDTO>(
      `/v1/delivery-types/${id}`,
    );
    return response.data;
  },

  createDeliveryType: async (
    payload: DeliveryTypeRequestDTO,
  ): Promise<DeliveryTypeDetailDTO> => {
    const response = await axiosInstance.post<DeliveryTypeDetailDTO>(
      "/v1/delivery-types",
      payload,
    );
    return response.data;
  },

  updateDeliveryType: async (
    id: number | string,
    payload: DeliveryTypeRequestDTO,
  ): Promise<DeliveryTypeDetailDTO> => {
    const response = await axiosInstance.put<DeliveryTypeDetailDTO>(
      `/v1/delivery-types/${id}`,
      payload,
    );
    return response.data;
  },
};
