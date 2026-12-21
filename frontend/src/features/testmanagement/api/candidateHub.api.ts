import axiosInstance from "@/shared/api/axios";
import type {
  CandidateAssessmentDetailDTO,
  CandidateLinkOverviewDTO,
  CandidatePeoplePageDTO,
  PeopleQuery,
} from "@/features/testmanagement/types/candidateHub";

import { fileNameOf } from "@/features/testmanagement/utils/candidateHub.utils";

const base = (assessmentId: string) =>
  "/v1/candidates/assessments/" + assessmentId;

export const candidateHubApi = {
  detail: async (
    assessmentId: string,
  ): Promise<CandidateAssessmentDetailDTO> => {
    const response = await axiosInstance.get<CandidateAssessmentDetailDTO>(
      base(assessmentId),
    );
    return response.data;
  },
  links: async (assessmentId: string): Promise<CandidateLinkOverviewDTO[]> => {
    const response = await axiosInstance.get<CandidateLinkOverviewDTO[]>(
      base(assessmentId) + "/links",
    );
    return response.data;
  },
  people: async (
    assessmentId: string,
    query: PeopleQuery,
  ): Promise<CandidatePeoplePageDTO> => {
    const response = await axiosInstance.get<CandidatePeoplePageDTO>(
      base(assessmentId) + "/people",
      {
        params: {
          q: query.q || undefined,
          linkId: query.linkId || undefined,
          status: query.status || undefined,
          sort: query.sort,
          needsGrading: query.needsGrading || undefined,
          page: query.page,
          size: query.size,
        },
      },
    );
    return response.data;
  },
  exportCsv: async (
    assessmentId: string,
    query: PeopleQuery,
  ): Promise<{ blob: Blob; fileName: string }> => {
    const response = await axiosInstance.get<Blob>(
      base(assessmentId) + "/people/export",
      {
        responseType: "blob",
        params: {
          q: query.q || undefined,
          linkId: query.linkId || undefined,
          status: query.status || undefined,
          sort: query.sort,
          needsGrading: query.needsGrading || undefined,
        },
      },
    );
    return {
      blob: response.data,
      fileName: fileNameOf(response.headers["content-disposition"]),
    };
  },
};
