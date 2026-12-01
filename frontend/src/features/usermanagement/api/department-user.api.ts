import axiosInstance from "@/shared/api/axios";
import type { PageResponse } from "@/shared/types";
import type { UserDTO } from "@/features/usermanagement/types";

export interface DepartmentUserQueryParams {
  search?: string;
  page?: number;
  size?: number;
  sort?: string;
  /** Also return members of every descendant department (each user once). */
  includeSubDepartments?: boolean;
}

export const departmentUserApi = {
  getDepartmentUsers: async (
    departmentId: number | string,
    params?: DepartmentUserQueryParams
  ): Promise<PageResponse<UserDTO>> => {
    const res = await axiosInstance.get<PageResponse<UserDTO>>(
      `/departments/${departmentId}/users`,
      { params }
    );
    return res.data;
  },

  getAvailableUsers: async (
    departmentId: number | string,
    params?: DepartmentUserQueryParams
  ): Promise<PageResponse<UserDTO>> => {
    const res = await axiosInstance.get<PageResponse<UserDTO>>(
      `/departments/${departmentId}/available-users`,
      { params }
    );
    return res.data;
  },

  addUsers: async (
    departmentId: number | string,
    userIds: number[]
  ): Promise<void> => {
    await axiosInstance.post(`/departments/${departmentId}/users`, {
      userIds,
    });
  },

  removeUser: async (
    departmentId: number | string,
    userId: number | string
  ): Promise<void> => {
    await axiosInstance.delete(`/departments/${departmentId}/users/${userId}`);
  },

  removeUsers: async (
    departmentId: number | string,
    userIds: number[]
  ): Promise<void> => {
    await axiosInstance.delete(`/departments/${departmentId}/users`, {
      data: { userIds },
    });
  },
};
