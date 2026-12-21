import axiosInstance from "@/shared/api/axios";
import type { UserPresence } from "../types/presence.types";

export const presenceApi = {
  getOnlineUsers: async (): Promise<UserPresence[]> => {
    const response = await axiosInstance.get<UserPresence[]>("/presence/users");
    return response.data;
  },
};

