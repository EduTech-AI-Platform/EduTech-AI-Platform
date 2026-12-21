import axiosInstance from "@/shared/api/axios";
import { candidateAttemptMonitoringApi } from "@/features/testmanagement/api/attempt-monitoring.api";
import type {
  ActivityEventHistoryResponse,
  ActivityEventRequest,
  ActivityEventResponse,
  AnomalySignalDetail,
  AnomalySignalResponse,
  AnomalyReviewResult,
  AttemptResultDecisionRequest,
  AttemptResultReviewResponse,
  MonitoringStartRequest,
  MonitoringStartResponse,
  MonitoringDecisionRequest,
  MonitoringDecisionResponse,
  MonitoringStatusResponse,
  PageResponse,
} from "@/features/testmanagement/types/monitoring-session";
import type { AnomalyReviewStatus } from "@/features/testmanagement/types/monitoring-session";
import type { ViolationLevel } from "@/features/testmanagement/types/monitoring_config";

const api = {
  getMonitoringByAttempt: async (attemptId: string): Promise<MonitoringStartResponse> => {
    const response = await axiosInstance.get<MonitoringStartResponse>("/v1/attempts/" + attemptId + "/monitoring");
    return response.data;
  },
  startMonitoring: async (attemptId: string, request: MonitoringStartRequest): Promise<MonitoringStartResponse> => {
    return candidateAttemptMonitoringApi.startMonitoring(attemptId, request);
  },
  getMonitoringStatus: async (monitoringId: string): Promise<MonitoringStatusResponse> => {
    const response = await axiosInstance.get<MonitoringStatusResponse>("/v1/monitoring/" + monitoringId);
    return response.data;
  },
  postActivityEvent: async (monitoringId: string, request: ActivityEventRequest): Promise<ActivityEventResponse> => {
    return candidateAttemptMonitoringApi.postActivityEvent(monitoringId, request);
  },
  postMonitoringDecision: async (monitoringId: string, request: MonitoringDecisionRequest): Promise<MonitoringDecisionResponse> => {
    const response = await axiosInstance.post<MonitoringDecisionResponse>(
      "/v1/monitoring/" + monitoringId + "/decisions",
      request,
    );
    return response.data;
  },
  getActivityEvents: async (monitoringId: string, page: number, size = 20): Promise<PageResponse<ActivityEventHistoryResponse>> => {
    const response = await axiosInstance.get<PageResponse<ActivityEventHistoryResponse>>(
      "/v1/monitoring/" + monitoringId + "/events",
      { params: { page, size, sort: "occurredAt,asc" } },
    );
    return response.data;
  },
  getAnomalySignals: async (params: {
    assessmentId?: string;
    attemptId?: string;
    level?: ViolationLevel;
    reviewStatus?: AnomalyReviewStatus;
    page?: number;
    size?: number;
  }): Promise<PageResponse<AnomalySignalResponse>> => {
    const response = await axiosInstance.get<PageResponse<AnomalySignalResponse>>("/v1/anomaly-signals", { params });
    return response.data;
  },
  getAnomalySignal: async (id: string): Promise<AnomalySignalDetail> => {
    const response = await axiosInstance.get<AnomalySignalDetail>("/v1/anomaly-signals/" + id);
    return response.data;
  },
  startAnomalyReview: async (id: string): Promise<AnomalySignalDetail> => {
    const response = await axiosInstance.post<AnomalySignalDetail>("/v1/anomaly-signals/" + id + "/start-review");
    return response.data;
  },
  addAnomalyNote: async (id: string, note: string): Promise<AnomalySignalDetail> => {
    const response = await axiosInstance.post<AnomalySignalDetail>("/v1/anomaly-signals/" + id + "/notes", { note });
    return response.data;
  },
  completeAnomalyReview: async (id: string, result: AnomalyReviewResult, reason: string): Promise<AnomalySignalDetail> => {
    const response = await axiosInstance.post<AnomalySignalDetail>("/v1/anomaly-signals/" + id + "/complete-review", { result, reason });
    return response.data;
  },
  reopenAnomalyReview: async (id: string, reason: string): Promise<AnomalySignalDetail> => {
    const response = await axiosInstance.post<AnomalySignalDetail>("/v1/anomaly-signals/" + id + "/reopen", { reason });
    return response.data;
  },
  getAttemptResultReview: async (attemptId: string): Promise<AttemptResultReviewResponse> => {
    const response = await axiosInstance.get<AttemptResultReviewResponse>("/v1/attempts/" + attemptId + "/result-review");
    return response.data;
  },
  postAttemptResultDecision: async (attemptId: string, request: AttemptResultDecisionRequest): Promise<unknown> => {
    const response = await axiosInstance.post("/v1/attempts/" + attemptId + "/decisions", request);
    return response.data;
  },
};

export default api;
