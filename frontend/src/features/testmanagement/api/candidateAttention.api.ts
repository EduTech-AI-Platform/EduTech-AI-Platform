import axiosInstance from "@/shared/api/axios";
import type { AttentionItemDTO } from "@/features/testmanagement/types/candidateAttention";

export const candidateAttentionApi = {
  needsAttention: async (): Promise<AttentionItemDTO[]> => {
    const response = await axiosInstance.get<AttentionItemDTO[]>(
      "/v1/candidates/attention",
    );
    return response.data;
  },
};
