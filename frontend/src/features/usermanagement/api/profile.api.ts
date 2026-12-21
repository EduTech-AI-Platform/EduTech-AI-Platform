import axiosInstance from "@/shared/api/axios";
import type { AuditDTO, UserProfileDTO, UserSessionDTO } from "@/features/usermanagement/types";

export const profileApi = {
  getProfile: async (): Promise<UserProfileDTO> => {
    const response = await axiosInstance.get<UserProfileDTO>("/profile");
    return response.data;
  },

  updateProfile: async (data: UserProfileDTO): Promise<UserProfileDTO> => {
    const response = await axiosInstance.patch<UserProfileDTO>("/profile", data);
    return response.data;
  },

  getSessions: async (): Promise<UserSessionDTO[]> => {
    const response = await axiosInstance.get<UserSessionDTO[]>("/profile/sessions");
    return response.data;
  },

  revokeAllSessions: async (): Promise<void> => {
    await axiosInstance.post("/profile/sessions/revoke-all");
  },

  revokeOtherSessions: async (): Promise<void> => {
    await axiosInstance.post("/profile/sessions/revoke-others");
  },

  revokeSession: async (sessionId: number): Promise<void> => {
    await axiosInstance.delete(`/profile/sessions/${sessionId}`);
  },

  getAuditLogs: async (): Promise<AuditDTO[]> => {
    const response = await axiosInstance.get<AuditDTO[]>("/profile/audit-logs");
    return response.data;
  },

  uploadAvatar: async (file: File): Promise<{ avatarUrl: string }> => {
    const formData = new FormData();
    formData.append("file", file);
    const response = await axiosInstance.post<{ avatarUrl: string }>("/profile/avatar", formData, {
      headers: {
        "Content-Type": "multipart/form-data",
      },
    });
    return response.data;
  },
};
