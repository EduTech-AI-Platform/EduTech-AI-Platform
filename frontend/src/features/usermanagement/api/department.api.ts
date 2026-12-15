import axiosInstance from "@/shared/api/axios";
import { createBaseApiService } from "@/shared/api/base-service.api";
import type { DepartmentDTO, DepartmentFilter, DepartmentTreeDTO } from "@/features/usermanagement/types";
import type { ImportResult, Pagination, PageResponse } from "@/shared/types";

type ParentDepartmentOption = Pick<DepartmentDTO, "id" | "code" | "name"> & { parentId: number | null };

const base = createBaseApiService<DepartmentDTO, DepartmentFilter>({
  path: "/departments",
});

export const departmentApi = {
  ...base,
  getParentOptions: async ({ page, size }: Pagination) =>
    (await axiosInstance.get<PageResponse<ParentDepartmentOption>>(
      "/departments/parent-options", { params: { page, size } },
    )).data,
  importToLocation: async (file: File, locationId: number): Promise<ImportResult> => {
    const formData = new FormData();
    formData.append("file", file);
    return (await axiosInstance.post<ImportResult>("/departments/import", formData, {
      params: { locationId },
      headers: { "Content-Type": "multipart/form-data" },
    })).data;
  },
  getTree: async (): Promise<DepartmentTreeDTO[]> =>
    (await axiosInstance.get<DepartmentTreeDTO[]>("/departments/tree")).data,
};
