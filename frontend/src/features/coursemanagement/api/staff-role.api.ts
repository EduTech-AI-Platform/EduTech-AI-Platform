import { createBaseApiService } from "@/shared/api/base-service.api";
import axiosInstance from "@/shared/api/axios";
import type {
  StaffRoleDetailDTO,
  StaffRoleFilterDTO,
  StaffRoleRequestDTO,
  StaffRoleSummaryDTO,
} from "../types/staff-role.types";

const baseStaffRoleService = createBaseApiService<
  StaffRoleSummaryDTO,
  StaffRoleFilterDTO
>({
  path: "/staff-roles",
});

export const staffRoleApi = {
  ...baseStaffRoleService,

  getById: async (id: number | string): Promise<StaffRoleDetailDTO> => {
    const response = await axiosInstance.get<StaffRoleDetailDTO>(
      `/staff-roles/${id}`,
    );
    return response.data;
  },

  createStaffRole: async (
    payload: StaffRoleRequestDTO,
  ): Promise<StaffRoleDetailDTO> => {
    const response = await axiosInstance.post<StaffRoleDetailDTO>(
      "/staff-roles",
      payload,
    );
    return response.data;
  },

  updateStaffRole: async (
    id: number | string,
    payload: StaffRoleRequestDTO,
  ): Promise<StaffRoleDetailDTO> => {
    const response = await axiosInstance.put<StaffRoleDetailDTO>(
      `/staff-roles/${id}`,
      payload,
    );
    return response.data;
  },
};
