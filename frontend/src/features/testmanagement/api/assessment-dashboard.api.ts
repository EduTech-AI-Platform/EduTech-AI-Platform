import axiosInstance from "@/shared/api/axios";
import type { AssessmentDashboard, AssessmentDashboardFilters } from "../types/assessment-dashboard";

export const assessmentDashboardApi = {
  async get(params: AssessmentDashboardFilters) {
    return (await axiosInstance.get<AssessmentDashboard>("/v1/assessment-dashboard", { params })).data;
  },
};
