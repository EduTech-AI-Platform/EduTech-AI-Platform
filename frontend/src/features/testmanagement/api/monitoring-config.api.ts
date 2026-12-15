import axiosInstance from "@/shared/api/axios";
import type {
  MonitoringAssessmentSummary,
  MonitoringSetupAssessmentSummary,
  MonitoringConfigCreateRequest,
  MonitoringConfigUpdateRequest,
  MonitoringConfigResponse,
} from "@/features/testmanagement/types";
import type { MonitoringParticipantsOverview, MonitoringReportResponse, PageResponse } from "@/features/testmanagement/types/monitoring-session";
import type { MonitoringParticipantSummary } from "@/features/testmanagement/types/monitoring-session";

const path = "/v1/monitoring-configs";

export const monitoringConfigApi = {
  getVisibleAssessments: async (): Promise<MonitoringAssessmentSummary[]> => {
    const response = await axiosInstance.get<MonitoringAssessmentSummary[]>(path + "/assessments/visible");
    return response.data;
  },
  getVisibleSetupAssessments: async (
    search?: string,
    antiCheatStatus: "ALL" | "ENABLED" | "NOT_ENABLED" = "ALL",
  ): Promise<MonitoringSetupAssessmentSummary[]> => {
    const response = await axiosInstance.get<Array<{
      assessment: MonitoringAssessmentSummary;
      monitoringConfigId: string | null;
      antiCheatEnabled: boolean;
    } | MonitoringAssessmentSummary>>(
      path + "/assessments/visible/setup",
      { params: { ...(search ? { search } : {}), antiCheatStatus } },
    );
    if (response.data.length === 0) return [];
    const firstItem = response.data[0];
    if (firstItem && "assessment" in firstItem && firstItem.assessment) {
      return response.data.map((item) => {
        if (!("assessment" in item) || !item.assessment) {
          throw new Error("The Anti-Cheat assessment response contains mixed data formats.");
        }
        return {
          ...item.assessment,
          monitoringConfigId: item.monitoringConfigId,
          antiCheatEnabled: item.antiCheatEnabled,
        };
      }).filter((item) => antiCheatStatus === "ALL"
        || (antiCheatStatus === "ENABLED" ? item.antiCheatEnabled : !item.antiCheatEnabled));
    }

    // Older running attempt-service builds return bare Assessment records and omit configured rows.
    // Read the full visible Assessment list and its real Monitoring Config state for compatibility.
    const visibleResponse = await axiosInstance.get<MonitoringAssessmentSummary[]>(path + "/assessments/visible");
    const normalizedSearch = search?.trim().toLocaleLowerCase();
    const assessments = visibleResponse.data.filter((assessment) => {
      if (assessment.status.toUpperCase() !== "PUBLISHED") return false;
      return !normalizedSearch
        || assessment.title.toLocaleLowerCase().includes(normalizedSearch)
        || (assessment.description ?? "").toLocaleLowerCase().includes(normalizedSearch);
    });

    const setupAssessments = await Promise.all(assessments.map(async (assessment) => {
      const configResponse = await axiosInstance.get<PageResponse<MonitoringConfigResponse>>(path, {
        params: { assessmentId: assessment.id, page: 0, size: 1 },
      });
      const config = configResponse.data.content.find((item) => item.assessmentId.toLowerCase() === assessment.id.toLowerCase()) ?? null;
      return {
        ...assessment,
        monitoringConfigId: config?.id ?? null,
        antiCheatEnabled: Boolean(config?.enabled && config.isActive),
      };
    }));
    return setupAssessments.filter((assessment) => antiCheatStatus === "ALL"
      || (antiCheatStatus === "ENABLED" ? assessment.antiCheatEnabled : !assessment.antiCheatEnabled));
  },
  getLiveMonitoringAssessments: async (): Promise<MonitoringAssessmentSummary[]> => {
    const response = await axiosInstance.get<MonitoringAssessmentSummary[]>(path + "/assessments/visible/live-monitoring");
    return response.data;
  },
  getActiveMonitoringSessionIds: async (assessmentId: string): Promise<string[]> => {
    const response = await axiosInstance.get<string[]>(
      path + "/assessments/" + encodeURIComponent(assessmentId) + "/active-monitoring-sessions",
    );
    return response.data;
  },
  getParticipants: async (assessmentId: string, search?: string): Promise<MonitoringParticipantSummary[]> => {
    const response = await axiosInstance.get<MonitoringParticipantSummary[]>(
      path + "/assessments/" + encodeURIComponent(assessmentId) + "/participants",
      { params: search ? { search } : undefined },
    );
    return response.data;
  },
  getDisqualifiedParticipants: async (assessmentId: string, search?: string): Promise<MonitoringParticipantSummary[]> => {
    const response = await axiosInstance.get<MonitoringParticipantSummary[]>(
      path + "/assessments/" + encodeURIComponent(assessmentId) + "/disqualified-participants",
      { params: search ? { search } : undefined },
    );
    return response.data;
  },
  getParticipantsOverview: async (assessmentId: string, search?: string): Promise<MonitoringParticipantsOverview> => {
    const response = await axiosInstance.get<MonitoringParticipantsOverview>(
      path + "/assessments/" + encodeURIComponent(assessmentId) + "/participants/overview",
      { params: search ? { search } : undefined },
    );
    return response.data;
  },
  getReport: async (assessmentId: string): Promise<MonitoringReportResponse> => {
    const response = await axiosInstance.get<MonitoringReportResponse>(
      path + "/assessments/" + encodeURIComponent(assessmentId) + "/report",
    );
    return response.data;
  },
  getAll: async (params: { assessmentId?: string; page?: number; size?: number }): Promise<PageResponse<MonitoringConfigResponse>> => {
    const response = await axiosInstance.get<PageResponse<MonitoringConfigResponse>>(path, { params });
    return response.data;
  },
  getById: async (id: string): Promise<MonitoringConfigResponse> => {
    const response = await axiosInstance.get<MonitoringConfigResponse>(path + "/" + id);
    return response.data;
  },
  create: async (payload: MonitoringConfigCreateRequest): Promise<MonitoringConfigResponse> => {
    const response = await axiosInstance.post<MonitoringConfigResponse>(path, payload);
    return response.data;
  },
  update: async (id: string, payload: MonitoringConfigUpdateRequest): Promise<MonitoringConfigResponse> => {
    const response = await axiosInstance.put<MonitoringConfigResponse>(path + "/" + encodeURIComponent(id), payload);
    return response.data;
  },
};
