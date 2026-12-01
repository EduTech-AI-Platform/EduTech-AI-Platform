import axiosInstance from "@/shared/api/axios";
import { createBaseApiService } from "@/shared/api/base-service.api";
import type { DepartmentDTO, DepartmentFilter, DepartmentTreeDTO } from "@/features/usermanagement/types";

const base = createBaseApiService<DepartmentDTO, DepartmentFilter>({
  path: "/departments",
});

export const departmentApi = {
  ...base,
  getTree: async (): Promise<DepartmentTreeDTO[]> =>
    (await axiosInstance.get<DepartmentTreeDTO[]>("/departments/tree")).data,
};
