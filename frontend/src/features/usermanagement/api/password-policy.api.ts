import axiosInstance from "@/shared/api/axios";
import type { PasswordPolicyDTO } from "../types/password-policy";

export const passwordPolicyApi = {
  get: async (): Promise<PasswordPolicyDTO> => {
    const response = await axiosInstance.get<PasswordPolicyDTO>("/password-policies");
    return response.data;
  },
  update: async (data: PasswordPolicyDTO): Promise<PasswordPolicyDTO> => {
    const response = await axiosInstance.put<PasswordPolicyDTO>("/password-policies", data);
    return response.data;
  },
  getPublic: async (): Promise<PasswordPolicyDTO> => {
    const response = await axiosInstance.get<PasswordPolicyDTO>("/password-policies/public");
    return response.data;
  },
};
