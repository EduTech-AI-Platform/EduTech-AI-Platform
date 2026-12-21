import { createBaseApiService } from "@/shared/api/base-service.api";
import axiosInstance from "@/shared/api/axios";
import type { PermissionDTO, PermissionFilter } from "@/features/usermanagement/types";

const path = "/permissions";

const base = createBaseApiService<PermissionDTO, PermissionFilter>({
  path: path,
});

export interface PermissionMatrixPage {
  content: PermissionDTO[];
  totalModules: number;
  totalPages: number;
  totalElements: number;
  page: number;
  size: number;
  moduleNames: string[];
}

export const permissionApi = Object.assign({}, base, {
  async getMatrixPage(page: number, size: number, search?: string): Promise<PermissionMatrixPage> {
    const response = await axiosInstance.get(`${path}/matrix-page`, { params: { page, size, search } });
    return response.data?.data ?? response.data;
  },
});
