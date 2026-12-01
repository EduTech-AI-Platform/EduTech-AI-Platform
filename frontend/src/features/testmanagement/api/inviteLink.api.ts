import axiosInstance from "@/shared/api/axios";
import type { CandidateMemberDTO } from "@/features/testmanagement/types/candidateGroup";
import type {
  CreateInviteLinkRequest,
  InviteLinkDTO,
} from "@/features/testmanagement/types/inviteLink";

const path = (assessmentId: string) =>
  "/v1/assessment/" + assessmentId + "/invite-links";

export const inviteLinkApi = {
  list: async (assessmentId: string): Promise<InviteLinkDTO[]> => {
    const response = await axiosInstance.get<InviteLinkDTO[]>(
      path(assessmentId),
    );
    return response.data;
  },
  get: async (assessmentId: string, id: string): Promise<InviteLinkDTO> => {
    const response = await axiosInstance.get<InviteLinkDTO>(
      path(assessmentId) + "/" + id,
    );
    return response.data;
  },
  create: async (
    assessmentId: string,
    payload: CreateInviteLinkRequest,
  ): Promise<InviteLinkDTO> => {
    const response = await axiosInstance.post<InviteLinkDTO>(
      path(assessmentId),
      payload,
    );
    return response.data;
  },
  revoke: async (assessmentId: string, id: string): Promise<InviteLinkDTO> => {
    const response = await axiosInstance.post<InviteLinkDTO>(
      path(assessmentId) + "/" + id + "/revoke",
    );
    return response.data;
  },
  participants: async (
    assessmentId: string,
    id: string,
  ): Promise<CandidateMemberDTO[]> => {
    const response = await axiosInstance.get<CandidateMemberDTO[]>(
      path(assessmentId) + "/" + id + "/participants",
    );
    return response.data;
  },
};
