import axiosInstance from "@/shared/api/axios";
import type { CandidateAssessmentOverviewPageDTO } from "@/features/testmanagement/types/candidateOverview";

export const candidateOverviewApi = {
  assessments: async (page: number, size: number): Promise<CandidateAssessmentOverviewPageDTO> => {
    const response = await axiosInstance.get<CandidateAssessmentOverviewPageDTO>(
      "/v1/candidates/assessments",
      { params: { page, size } },
    );
    return response.data;
  },
};
