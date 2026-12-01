import axiosInstance from "@/shared/api/axios";
import type { CurrentAccessDTO } from "@/shared/auth/types/access";

export const currentAccessApi = {
  get: async (): Promise<CurrentAccessDTO> =>
    (await axiosInstance.get<CurrentAccessDTO>("/me/access")).data,
};
