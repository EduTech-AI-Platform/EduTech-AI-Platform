import type { AxiosInstance } from "axios";
import axiosInstance from "@/shared/api/axios";
import type {
  AttemptAnswerInput,
  AttemptDTO,
  AttemptSaveResult,
} from "@/features/testmanagement/types/attempt";

export interface AttemptApi {
  start: (assessmentId: string) => Promise<AttemptDTO>;
  save: (
    attemptId: string,
    answers: AttemptAnswerInput[],
  ) => Promise<AttemptSaveResult>;
  submit: (
    attemptId: string,
    answers: AttemptAnswerInput[],
  ) => Promise<AttemptDTO>;
}

export function createAttemptApi(client: AxiosInstance): AttemptApi {
  return {
    start: async (assessmentId) => {
      const response = await client.post<AttemptDTO>(
        "/v1/assessment/" + assessmentId + "/attempts",
      );
      return response.data;
    },
    save: async (attemptId, answers) => {
      const response = await client.put<AttemptSaveResult>(
        "/v1/attempts/" + attemptId + "/answers",
        { answers },
      );
      return response.data;
    },
    submit: async (attemptId, answers) => {
      const response = await client.post<AttemptDTO>(
        "/v1/attempts/" + attemptId + "/submit",
        { answers },
      );
      return response.data;
    },
  };
}

export const attemptApi = createAttemptApi(axiosInstance);
