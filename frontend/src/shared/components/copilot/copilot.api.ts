import axiosInstance from "@/shared/api/axios";
import { getApiErrorMessage } from "@/shared/utils/api-error.utils";
import type {
  CopilotAudioPlanMetadata,
  CopilotEffectivePolicy,
  CopilotPolicyAdminResponse,
  CopilotPolicySnapshot,
  CopilotPolicyUpdateRequest,
  CopilotQueryOption,
  CopilotPlanResponse,
  CopilotTextPlanRequest,
} from "./copilot.types";

// The shared client supplies the /api prefix.
const copilotPath = "/v1/copilot";
const planErrorMessage = "Copilot could not prepare a plan. Please try again.";

export const copilotApi = {
  async effectivePolicy(): Promise<CopilotEffectivePolicy> {
    return (await axiosInstance.get<CopilotEffectivePolicy>(copilotPath + "/policy/effective")).data;
  },

  async getAdminPolicy(): Promise<CopilotPolicyAdminResponse> {
    return (await axiosInstance.get<CopilotPolicyAdminResponse>(copilotPath + "/policy")).data;
  },

  async updateAdminPolicy(payload: CopilotPolicyUpdateRequest): Promise<CopilotPolicySnapshot> {
    return (await axiosInstance.put<CopilotPolicySnapshot>(copilotPath + "/policy", payload)).data;
  },

  async queries(): Promise<CopilotQueryOption[]> {
    return (await axiosInstance.get<CopilotQueryOption[]>(copilotPath + "/queries")).data;
  },

  async planText(payload: CopilotTextPlanRequest, signal?: AbortSignal): Promise<CopilotPlanResponse> {
    try {
      const response = signal
        ? await axiosInstance.post<CopilotPlanResponse>(copilotPath + "/plan", payload, { signal })
        : await axiosInstance.post<CopilotPlanResponse>(copilotPath + "/plan", payload);
      const { data } = response;
      return data;
    } catch (error) {
      throw new Error(getApiErrorMessage(error, planErrorMessage), { cause: error });
    }
  },

  async planAudio(audio: Blob, metadata: CopilotAudioPlanMetadata, signal?: AbortSignal): Promise<CopilotPlanResponse> {
    const formData = new FormData();
    formData.append("audio", audio, "copilot-audio");
    formData.append("metadata", new Blob([JSON.stringify(metadata)], { type: "application/json" }));

    try {
      const config = {
        headers: { "Content-Type": "multipart/form-data" },
        ...(signal ? { signal } : {}),
      };
      const { data } = await axiosInstance.post<CopilotPlanResponse>(copilotPath + "/plan-audio", formData, config);
      return data;
    } catch (error) {
      throw new Error(getApiErrorMessage(error, planErrorMessage), { cause: error });
    }
  },

  async transcribeAudio(audio: Blob, signal?: AbortSignal): Promise<{ transcript: string }> {
    const formData = new FormData();
    formData.append("audio", audio, "copilot-audio");
    try {
      const config = {
        headers: { "Content-Type": "multipart/form-data" },
        ...(signal ? { signal } : {}),
      };
      const { data } = await axiosInstance.post<{ transcript: string }>(copilotPath + "/transcribe-audio", formData, config);
      return data;
    } catch (error) {
      throw new Error(getApiErrorMessage(error, "Copilot could not transcribe this recording. Please try again."), { cause: error });
    }
  },
};
