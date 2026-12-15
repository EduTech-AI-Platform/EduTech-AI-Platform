import axiosInstance from "@/shared/api/axios";
import type {
  AddCandidatesResponse,
  CandidateGroupDTO,
  CandidateInput,
  CandidateMemberDTO,
  CreateCandidateGroupRequest,
  IssueInvitationsResponse,
  SendInvitationsResponse,
} from "@/features/testmanagement/types/candidateGroup";

const path = "/v1/candidate-groups";

export const candidateGroupApi = {
  close: async (id: string): Promise<void> => { await axiosInstance.post(`${path}/${id}/close`); },
  getAll: async (): Promise<CandidateGroupDTO[]> => {
    const response = await axiosInstance.get<CandidateGroupDTO[]>(path);
    return response.data;
  },
  getById: async (id: string): Promise<CandidateGroupDTO> => {
    const response = await axiosInstance.get<CandidateGroupDTO>(
      path + "/" + id,
    );
    return response.data;
  },
  create: async (
    payload: CreateCandidateGroupRequest,
  ): Promise<CandidateGroupDTO> => {
    const response = await axiosInstance.post<CandidateGroupDTO>(path, payload);
    return response.data;
  },
  getMembers: async (groupId: string): Promise<CandidateMemberDTO[]> => {
    const response = await axiosInstance.get<CandidateMemberDTO[]>(
      path + "/" + groupId + "/members",
    );
    return response.data;
  },
  addMembers: async (
    groupId: string,
    candidates: CandidateInput[],
  ): Promise<AddCandidatesResponse> => {
    const response = await axiosInstance.post<AddCandidatesResponse>(
      path + "/" + groupId + "/members",
      { candidates },
    );
    return response.data;
  },
  removeMember: async (groupId: string, memberId: string): Promise<void> => {
    await axiosInstance.delete(path + "/" + groupId + "/members/" + memberId);
  },
  issueInvitations: async (
    groupId: string,
    memberIds: string[],
  ): Promise<IssueInvitationsResponse> => {
    const response = await axiosInstance.post<IssueInvitationsResponse>(
      path + "/" + groupId + "/invitations",
      { memberIds },
    );
    return response.data;
  },
  sendInvitations: async (
    groupId: string,
    memberIds: string[],
    timeZone: string,
  ): Promise<SendInvitationsResponse> => {
    const response = await axiosInstance.post<SendInvitationsResponse>(
      path + "/" + groupId + "/invitations/send",
      { memberIds, timeZone },
    );
    return response.data;
  },
  revokeInvitation: async (
    groupId: string,
    memberId: string,
  ): Promise<void> => {
    await axiosInstance.post(
      path + "/" + groupId + "/invitations/" + memberId + "/revoke",
    );
  },
};
