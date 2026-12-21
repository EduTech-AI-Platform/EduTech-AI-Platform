import axiosInstance from "@/shared/api/axios";
import type { GuestEnterResponse } from "@/features/testmanagement/types/guest";
import type { MyAssessmentDTO } from "@/features/testmanagement/types/myAssessment";

export const myAssessmentApi = {
  list: async (): Promise<MyAssessmentDTO[]> => {
    const response =
      await axiosInstance.get<MyAssessmentDTO[]>("/v1/me/assessments");
    return response.data;
  },
  begin: async (memberId: string): Promise<GuestEnterResponse> => {
    const response = await axiosInstance.post<GuestEnterResponse>(
      "/v1/me/assessments/" + memberId + "/begin",
    );
    return response.data;
  },
  joinWithAccount: async (token: string): Promise<GuestEnterResponse> => {
    const response = await axiosInstance.post<GuestEnterResponse>(
      "/v1/me/links/join",
      { token },
    );
    return response.data;
  },
};
