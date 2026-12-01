import axiosInstance from "@/shared/api/axios";
import type { UserDTO, UserFilter } from "@/features/usermanagement/types";
import { createBaseApiService } from "@/shared/api/base-service.api";
import type { Pagination } from "@/shared/types/common/pageable";

const path = "/users";

const base = createBaseApiService<UserDTO, UserFilter>({ path: path });

export const userApi = {
  ...base,
  checkAvailability: async (email?: string, userCode?: string): Promise<{ emailTaken: boolean; userCodeTaken: boolean }> => {
    const response = await axiosInstance.get<{ emailTaken: boolean; userCodeTaken: boolean }>("/users/availability", {
      params: { email, userCode },
    });
    return response.data;
  },
  create: (data: Partial<UserDTO>) => base.create({ isActive: false, ...data } as UserDTO),
  unlock: async (id: number): Promise<void> => {
    await axiosInstance.post(`/users/${id}/unlock`);
  },
  resendInvitation: async (id: number): Promise<void> => {
    await axiosInstance.post(`/users/${id}/resend-invitation`);
  },
  uploadAvatar: async (userId: number, file: File): Promise<{ avatarUrl: string }> => {
    const formData = new FormData();
    formData.append("file", file);
    const response = await axiosInstance.post<{ avatarUrl: string }>("/profile/avatar", formData, {
      params: { userId },
      headers: {
        "Content-Type": "multipart/form-data",
      },
    });
    return response.data;
  },
};

/** Only the management list hides deactivated accounts; other user consumers keep their API. */
export const userManagementListApi = {
  ...userApi,
  getPage: (pagination: Pagination, search?: string, filter?: UserFilter) =>
    userApi.getPage(pagination, search, { ...filter, excludedStatus: "DEACTIVATED" }),
};
