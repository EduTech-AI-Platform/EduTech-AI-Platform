import { createBaseApiService } from "@/shared/api/base-service.api";
import axiosInstance from "@/shared/api/axios";
import type { AuditDTO, AuditFilter } from "@/features/usermanagement/types";

const baseService = createBaseApiService<AuditDTO, AuditFilter>({
  path: "/audits",
});

export const auditApi = {
  ...baseService,
  getDistinctActors: async (): Promise<string[]> => {
    const response = await axiosInstance.get<string[]>("/audits/actors");
    return response.data;
  },
  getDistinctModules: async (): Promise<string[]> => {
    const response = await axiosInstance.get<string[]>("/audits/modules");
    return response.data;
  },
};
