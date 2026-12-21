import axiosInstance from "@/shared/api/axios";
import type {
  AttemptGradingDTO,
  ManualGradeRequest,
  ReleaseAllDTO,
} from "@/features/testmanagement/types/attemptGrading";

const path = (assessmentId: string, attemptId: string) =>
  "/v1/assessment/" + assessmentId + "/grading/attempts/" + attemptId;

export const attemptGradingApi = {
  get: async (
    assessmentId: string,
    attemptId: string,
  ): Promise<AttemptGradingDTO> => {
    const response = await axiosInstance.get<AttemptGradingDTO>(
      path(assessmentId, attemptId),
    );
    return response.data;
  },
  release: async (
    assessmentId: string,
    attemptId: string,
  ): Promise<AttemptGradingDTO> => {
    const response = await axiosInstance.post<AttemptGradingDTO>(
      path(assessmentId, attemptId) + "/release",
    );
    return response.data;
  },
  releaseAll: async (assessmentId: string): Promise<ReleaseAllDTO> => {
    const response = await axiosInstance.post<ReleaseAllDTO>(
      "/v1/assessment/" + assessmentId + "/grading/release",
    );
    return response.data;
  },
  saveGrade: async (
    assessmentId: string,
    attemptId: string,
    questionId: string,
    payload: ManualGradeRequest,
  ): Promise<AttemptGradingDTO> => {
    const response = await axiosInstance.put<AttemptGradingDTO>(
      path(assessmentId, attemptId) + "/items/" + questionId,
      payload,
    );
    return response.data;
  },
};
