import type { SmartExtractResult } from "@/shared/components/voice/voice-field.types";
import axiosInstance from "@/shared/api/axios";
import type { RoleAssignmentOptionDTO, UserDTO, UserFilter, UserType } from "@/features/usermanagement/types";
import type { UserVoiceFieldName } from "@/features/usermanagement/components/voice/user-voice-fields";
import { createBaseApiService } from "@/shared/api/base-service.api";
import type { Pagination } from "@/shared/types/common/pageable";

const path = "/users";

const base = createBaseApiService<UserDTO, UserFilter>({ path: path });

export const userApi = {
  ...base,
  checkAvailability: async (email?: string, account?: string): Promise<{ emailTaken: boolean; accountTaken: boolean }> => {
    const response = await axiosInstance.get<{ emailTaken: boolean; accountTaken: boolean }>("/users/availability", {
      params: { email, account },
    });
    return response.data;
  },
  getAssignableRoles: async (): Promise<RoleAssignmentOptionDTO[]> => {
    const response = await axiosInstance.get<RoleAssignmentOptionDTO[]>(`${path}/assignable-roles`);
    return response.data;
  },
  extractVoiceSummary: async (request: {
    transcript: string;
    mode: "create" | "edit";
    userType: UserType;
    allowedFields: UserVoiceFieldName[];
    catalogOptions?: Record<string, Array<{id:string;label:string}>>;
  }): Promise<SmartExtractResult<UserVoiceFieldName>> => {
    const response = await axiosInstance.post<SmartExtractResult<UserVoiceFieldName>>(
      "/users/voice-summary/extract",
      request,
    );
    return response.data;
  },
  extractVoiceAudio: async (audio: Blob, metadata: {mode: "create" | "edit"; userType: UserType; allowedFields: UserVoiceFieldName[]; catalogOptions?: Record<string, Array<{id:string;label:string}>>}): Promise<SmartExtractResult<UserVoiceFieldName>> => {
    const extension = audio.type.startsWith("audio/mp4") ? "mp4" : audio.type.startsWith("audio/ogg") ? "ogg" : audio.type.startsWith("audio/wav") ? "wav" : audio.type.startsWith("audio/mpeg") ? "mp3" : "webm";
    const data = new FormData();
    data.append("audio", audio, `voice-summary.${extension}`);
    data.append("metadata", new Blob([JSON.stringify(metadata)], {type:"application/json"}));
    const response = await axiosInstance.post<SmartExtractResult<UserVoiceFieldName>>("/users/voice-summary/extract-audio", data, {headers:{"Content-Type":"multipart/form-data"}});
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
