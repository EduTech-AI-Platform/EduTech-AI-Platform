import axiosInstance from "@/shared/api/axios";
import type {
  ApproveJobRequest,
  GenerateK6Request,
  GenerateK6Response,
  GeneratePlaywrightRequest,
  GeneratePlaywrightResponse,
  K6RunRequest,
  K6RunResponse,
  PlaywrightRunRequest,
  PlaywrightRunResponse,
  TestJobDetailResponse,
  TestJobSummaryResponse,
} from "../types/testing.types";

export const testingApi = {
  getHealth: async (): Promise<{ status: string }> => {
    const response = await axiosInstance.get<{ status: string }>("/testing/health");
    return response.data;
  },

  getServices: async (): Promise<string[]> => {
    const response = await axiosInstance.get<string[]>("/testing/services");
    return response.data;
  },

  generatePlaywright: async (
    payload: GeneratePlaywrightRequest,
  ): Promise<GeneratePlaywrightResponse> => {
    const response = await axiosInstance.post<GeneratePlaywrightResponse>(
      "/testing/generate/playwright",
      payload,
      { timeout: 90_000 },
    );
    return response.data;
  },

  runPlaywright: async (payload: PlaywrightRunRequest): Promise<PlaywrightRunResponse> => {
    const response = await axiosInstance.post<PlaywrightRunResponse>(
      "/testing/runs/playwright",
      payload,
      { timeout: 150_000 },
    );
    return response.data;
  },

  generateK6: async (payload: GenerateK6Request): Promise<GenerateK6Response> => {
    const response = await axiosInstance.post<GenerateK6Response>(
      "/testing/generate/k6",
      payload,
      { timeout: 90_000 },
    );
    return response.data;
  },

  runK6: async (payload: K6RunRequest): Promise<K6RunResponse> => {
    const response = await axiosInstance.post<K6RunResponse>(
      "/testing/runs/k6",
      payload,
      { timeout: 180_000 },
    );
    return response.data;
  },

  listJobs: async (): Promise<TestJobSummaryResponse[]> => {
    const response = await axiosInstance.get<TestJobSummaryResponse[]>("/testing/jobs");
    return response.data;
  },

  getJobDetail: async (jobId: number): Promise<TestJobDetailResponse> => {
    const response = await axiosInstance.get<TestJobDetailResponse>(`/testing/jobs/${jobId}`);
    return response.data;
  },

  approveAndRunJob: async (
    jobId: number,
    payload: ApproveJobRequest,
  ): Promise<TestJobDetailResponse> => {
    const response = await axiosInstance.post<TestJobDetailResponse>(
      `/testing/jobs/${jobId}/approve`,
      payload,
      { timeout: 180_000 },
    );
    return response.data;
  },
};
