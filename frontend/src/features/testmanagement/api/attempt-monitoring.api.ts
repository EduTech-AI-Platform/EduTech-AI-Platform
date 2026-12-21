import type { AxiosInstance } from "axios";
import axiosInstance from "@/shared/api/axios";
import type {
  ActivityEventRequest,
  ActivityEventResponse,
  CandidateMonitoringStatusResponse,
  MonitoringStartRequest,
  MonitoringStartResponse,
} from "@/features/testmanagement/types/monitoring-session";

export interface CandidateAttemptMonitoringApi {
  startMonitoring: (
    attemptId: string,
    request: MonitoringStartRequest,
  ) => Promise<MonitoringStartResponse>;
  getCandidateStatus: (attemptId: string) => Promise<CandidateMonitoringStatusResponse>;
  rejoin: (attemptId: string) => Promise<CandidateMonitoringStatusResponse>;
  postActivityEvent: (
    monitoringId: string,
    request: ActivityEventRequest,
  ) => Promise<ActivityEventResponse>;
}

export function createCandidateAttemptMonitoringApi(
  client: AxiosInstance,
): CandidateAttemptMonitoringApi {
  return {
    startMonitoring: async (attemptId, request) => {
      const response = await client.post<MonitoringStartResponse>(
        `/v1/attempts/${attemptId}/monitoring/start`,
        request,
      );
      return response.data;
    },
    getCandidateStatus: async (attemptId) => {
      const response = await client.get<CandidateMonitoringStatusResponse>(
        `/v1/attempts/${attemptId}/monitoring/candidate-status`,
      );
      return response.data;
    },
    rejoin: async (attemptId) => {
      const response = await client.post<CandidateMonitoringStatusResponse>(
        `/v1/attempts/${attemptId}/monitoring/rejoin`,
        { requestId: globalThis.crypto?.randomUUID?.() ?? `${Date.now()}-${Math.random()}` },
      );
      return response.data;
    },
    postActivityEvent: async (monitoringId, request) => {
      const response = await client.post<ActivityEventResponse>(
        `/v1/monitoring/${monitoringId}/events`,
        request,
      );
      return response.data;
    },
  };
}

export const candidateAttemptMonitoringApi =
  createCandidateAttemptMonitoringApi(axiosInstance);
