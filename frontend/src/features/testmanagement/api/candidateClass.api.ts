import axiosInstance from "@/shared/api/axios";
import type { ClassOptionDTO } from "@/features/testmanagement/types/inviteLink";

export const candidateClassApi = {
  search: async (
    text: string,
    topicId?: number | null,
  ): Promise<ClassOptionDTO[]> => {
    const response = await axiosInstance.get<ClassOptionDTO[]>(
      "/v1/candidates/classes",
      { params: { keyword: text || undefined, topicId: topicId ?? undefined } },
    );
    return response.data;
  },
};
