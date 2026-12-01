import axiosInstance from "@/shared/api/axios";
import type { CandidateAssessmentOverviewDTO } from "@/features/testmanagement/types/candidateOverview";

export const candidateOverviewApi = {
  assessments: async (): Promise<CandidateAssessmentOverviewDTO[]> => {
    const response = await axiosInstance.get<CandidateAssessmentOverviewDTO[]>(
      "/v1/candidates/assessments",
    );
    return response.data;
  },
};
