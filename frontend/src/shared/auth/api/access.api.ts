import axiosInstance from "@/shared/api/axios";
import type { CurrentAccessDTO } from "@/shared/auth/types/access";

export const currentAccessApi = {
  getDepartments: async (permission: string): Promise<{ id: number; name: string }[]> =>
    (await axiosInstance.get<{ id: number; name: string }[]>("/me/access/departments", { params: { permission } })).data,
  get: async (): Promise<CurrentAccessDTO> =>
    (await axiosInstance.get<CurrentAccessDTO>("/me/access")).data,
};
