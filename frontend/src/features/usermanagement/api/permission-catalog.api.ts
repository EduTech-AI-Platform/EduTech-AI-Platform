import axiosInstance from "@/shared/api/axios";
import type { PermissionCatalogDTO } from "@/features/usermanagement/types/permission-catalog";

export const permissionCatalogApi = {
  async getCatalog(): Promise<PermissionCatalogDTO> {
    const response = await axiosInstance.get("/permissions/catalog");
    return response.data?.data ?? response.data;
  },
};
