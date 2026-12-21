import axiosInstance from "@/shared/api/axios";
import { getApiErrorMessage } from "@/shared/utils/api-error.utils";
import type {
  CopilotAudioPlanMetadata,
  CopilotQueryOption,
  CopilotPlanResponse,
  CopilotTextPlanRequest,
} from "./copilot.types";

// The shared client supplies the /api prefix.
const copilotPath = "/v1/copilot";
const planErrorMessage = "Copilot could not prepare a plan. Please try again.";

export const copilotApi = {
  async queries(): Promise<CopilotQueryOption[]> {
    return (await axiosInstance.get<CopilotQueryOption[]>(copilotPath + "/queries")).data;
  },

  async planText(payload: CopilotTextPlanRequest): Promise<CopilotPlanResponse> {
    try {
      const { data } = await axiosInstance.post<CopilotPlanResponse>(copilotPath + "/plan", payload);
      return data;
    } catch (error) {
      throw new Error(getApiErrorMessage(error, planErrorMessage), { cause: error });
    }
  },

  async planAudio(audio: Blob, metadata: CopilotAudioPlanMetadata): Promise<CopilotPlanResponse> {
    const formData = new FormData();
    formData.append("audio", audio, "copilot-audio");
    formData.append("metadata", new Blob([JSON.stringify(metadata)], { type: "application/json" }));

    try {
      const { data } = await axiosInstance.post<CopilotPlanResponse>(copilotPath + "/plan-audio", formData, {
        headers: { "Content-Type": "multipart/form-data" },
      });
      return data;
    } catch (error) {
      throw new Error(getApiErrorMessage(error, planErrorMessage), { cause: error });
    }
  },
};
