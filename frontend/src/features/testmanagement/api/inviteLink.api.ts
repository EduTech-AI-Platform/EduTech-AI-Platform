import axiosInstance from "@/shared/api/axios";
import type { CandidateMemberDTO } from "@/features/testmanagement/types/candidateGroup";
import type {
  CreateInviteLinkRequest,
  InviteLinkDTO,
  LinkInvitationResultDTO,
  RosterSyncDTO,
  SendLinkInvitationsRequest,
  UpdateInviteLinkRequest,
} from "@/features/testmanagement/types/inviteLink";

const path = (assessmentId: string) =>
  "/v1/assessment/" + assessmentId + "/invite-links";

export const inviteLinkApi = {
  listForAssessments: async (assessmentIds: string[]): Promise<Record<string, InviteLinkDTO[]>> => {
    if (assessmentIds.length === 0) return {};
    const response = await axiosInstance.get<Record<string, InviteLinkDTO[]>>(
      "/v1/assessment/invite-links/batch",
      { params: { assessmentIds: assessmentIds.join(",") } },
    );
    return response.data;
  },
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
  update: async (
    assessmentId: string,
    id: string,
    payload: UpdateInviteLinkRequest,
  ): Promise<InviteLinkDTO> => {
    const response = await axiosInstance.put<InviteLinkDTO>(
      path(assessmentId) + "/" + id,
      payload,
    );
    return response.data;
  },
  syncRoster: async (
    assessmentId: string,
    id: string,
  ): Promise<RosterSyncDTO> => {
    const response = await axiosInstance.post<RosterSyncDTO>(
      path(assessmentId) + "/" + id + "/sync-roster",
    );
    return response.data;
  },
  revoke: async (assessmentId: string, id: string): Promise<InviteLinkDTO> => {
    const response = await axiosInstance.post<InviteLinkDTO>(
      path(assessmentId) + "/" + id + "/revoke",
    );
    return response.data;
  },
  sendInvitations: async (
    assessmentId: string,
    id: string,
    payload: SendLinkInvitationsRequest,
  ): Promise<LinkInvitationResultDTO> => {
    const response = await axiosInstance.post<LinkInvitationResultDTO>(
      path(assessmentId) + "/" + id + "/invitations",
      payload,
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
