import axiosInstance from "@/shared/api/axios";
import type { SecuritySettingDTO } from "../types/security-setting";

export const securitySettingApi = {
  get: async (): Promise<SecuritySettingDTO> => {
    const response = await axiosInstance.get<SecuritySettingDTO>("/security-settings");
    return response.data;
  },
  update: async (data: SecuritySettingDTO): Promise<SecuritySettingDTO> => {
    const response = await axiosInstance.put<SecuritySettingDTO>("/security-settings", data);
    return response.data;
  },
};

