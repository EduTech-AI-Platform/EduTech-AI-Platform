import axiosInstance from "@/shared/api/axios";
import { createBaseApiService } from "@/shared/api/base-service.api";
import type { PermissionModuleDTO, PermissionModuleFilter } from "@/features/usermanagement/types/permission-module";
import type { PermissionDTO } from "@/features/usermanagement/types/permission";
import type { PageResponse } from "@/shared/types";

interface PermissionPageParams {
  search?: string;
  page?: number;
  size?: number;
}

const path = "/permissions/modules";
const base = createBaseApiService<PermissionModuleDTO, PermissionModuleFilter>({ path });

export const permissionModuleApi = Object.assign({}, base, {
  async create(data: PermissionModuleDTO) {
    return base.create({
      ...data,
      displayOrder: Number.isFinite(Number(data.displayOrder)) ? Number(data.displayOrder) : 0,
      isActive: true,
    });
  },
  async update(id: string, data: PermissionModuleDTO) {
    return base.update(id, {
      ...data,
      displayOrder: Number.isFinite(Number(data.displayOrder)) ? Number(data.displayOrder) : 0,
    });
  },
  async deactivate(id: string | number) {
    return axiosInstance.post(`${path}/${id}/deactivate`);
  },
  async reactivate(id: string | number) {
    return axiosInstance.post(`${path}/${id}/reactivate`);
  },
  async getPermissions(moduleId: number, params: PermissionPageParams): Promise<PageResponse<PermissionDTO>> {
    const response = await axiosInstance.get(`${path}/${moduleId}/permissions`, { params });
    return response.data?.data ?? response.data;
  },
  async getAssignablePermissions(
    moduleId: number,
    params: PermissionPageParams & { unassignedOnly: boolean },
  ): Promise<PageResponse<PermissionDTO>> {
    const response = await axiosInstance.get(`${path}/${moduleId}/assignable-permissions`, { params });
    return response.data?.data ?? response.data;
  },
  async assignPermissions(moduleId: number, permissionIds: number[]) {
    const response = await axiosInstance.post(`${path}/${moduleId}/permissions`, { permissionIds });
    return response.data?.data ?? response.data;
  },
  async unassignPermissions(moduleId: number, permissionIds: number[]) {
    const response = await axiosInstance.delete(`${path}/${moduleId}/permissions`, { data: { permissionIds } });
    return response.data?.data ?? response.data;
  },
});
