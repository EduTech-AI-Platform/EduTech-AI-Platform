import axiosInstance from "@/shared/api/axios";
import type { Pagination, PageResponse } from "@/shared/types";
import type {
  RoleAssignmentDTO,
  RoleAssignmentOptionDTO,
  RoleAssignmentRequest,
} from "@/features/usermanagement/types/access";

export const userRoleAssignmentApi = {
  get: async (userId: string | number): Promise<RoleAssignmentDTO[]> =>
    (await axiosInstance.get<RoleAssignmentDTO[]>(`/users/${userId}/role-assignments`)).data,

  replace: async (
    userId: string | number,
    assignments: RoleAssignmentRequest[],
  ): Promise<RoleAssignmentDTO[]> =>
    (await axiosInstance.put<RoleAssignmentDTO[]>(
      `/users/${userId}/role-assignments`,
      { assignments },
    )).data,

  getRoleOptions: async (): Promise<RoleAssignmentOptionDTO[]> =>
    (await axiosInstance.get<RoleAssignmentOptionDTO[]>("/rbac/role-assignment-options")).data,

  getUsers: async (pagination: Pagination): Promise<PageResponse<{ id: number; email: string; firstName: string; lastName?: string }>> => {
    const { sort, ...rest } = pagination;
    const params = new URLSearchParams();
    Object.entries(rest).forEach(([key, value]) => {
      if (value !== undefined && value !== null) params.append(key, String(value));
    });
    if (sort) {
      (Array.isArray(sort) ? sort : [sort]).forEach((item) => params.append("sort", item));
    }
    return (await axiosInstance.get("/users", { params })).data;
  },
};
