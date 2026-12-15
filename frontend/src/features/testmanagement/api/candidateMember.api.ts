import axiosInstance from "@/shared/api/axios";
import type {
  CandidateMemberDetailDTO,
  EntryCodeDTO,
} from "@/features/testmanagement/types/candidateMember";

const path = (assessmentId: string, linkId: string, memberId: string) =>
  "/v1/candidates/assessments/" +
  assessmentId +
  "/links/" +
  linkId +
  "/members/" +
  memberId;

export const candidateMemberApi = {
  get: async (
    assessmentId: string,
    linkId: string,
    memberId: string,
  ): Promise<CandidateMemberDetailDTO> => {
    const response = await axiosInstance.get<CandidateMemberDetailDTO>(
      path(assessmentId, linkId, memberId),
    );
    return response.data;
  },
  updateName: async (
    assessmentId: string,
    linkId: string,
    memberId: string,
    fullName: string,
  ): Promise<CandidateMemberDetailDTO> => {
    const response = await axiosInstance.put<CandidateMemberDetailDTO>(
      path(assessmentId, linkId, memberId) + "/name",
      { fullName },
    );
    return response.data;
  },
  addNote: async (
    assessmentId: string,
    linkId: string,
    memberId: string,
    text: string,
  ): Promise<CandidateMemberDetailDTO> => {
    const response = await axiosInstance.post<CandidateMemberDetailDTO>(
      path(assessmentId, linkId, memberId) + "/notes",
      { text },
    );
    return response.data;
  },
  issueEntryCode: async (
    assessmentId: string,
    linkId: string,
    memberId: string,
  ): Promise<EntryCodeDTO> => {
    const response = await axiosInstance.post<EntryCodeDTO>(
      path(assessmentId, linkId, memberId) + "/entry-code",
    );
    return response.data;
  },
  grantAttempts: async (
    assessmentId: string,
    linkId: string,
    memberId: string,
    count: number,
    reason: string,
  ): Promise<CandidateMemberDetailDTO> => {
    const response = await axiosInstance.post<CandidateMemberDetailDTO>(
      path(assessmentId, linkId, memberId) + "/extra-attempts",
      { count, reason },
    );
    return response.data;
  },
  addTime: async (
    assessmentId: string,
    linkId: string,
    memberId: string,
    minutes: number,
    reason: string,
  ): Promise<CandidateMemberDetailDTO> => {
    const response = await axiosInstance.post<CandidateMemberDetailDTO>(
      path(assessmentId, linkId, memberId) + "/add-time",
      { minutes, reason },
    );
    return response.data;
  },
  revoke: async (
    assessmentId: string,
    linkId: string,
    memberId: string,
    reason: string,
  ): Promise<CandidateMemberDetailDTO> => {
    const response = await axiosInstance.post<CandidateMemberDetailDTO>(
      path(assessmentId, linkId, memberId) + "/revoke",
      { reason },
    );
    return response.data;
  },
  reinstate: async (
    assessmentId: string,
    linkId: string,
    memberId: string,
    reason: string,
  ): Promise<CandidateMemberDetailDTO> => {
    const response = await axiosInstance.post<CandidateMemberDetailDTO>(
      path(assessmentId, linkId, memberId) + "/reinstate",
      { reason },
    );
    return response.data;
  },
};
