import axiosInstance from "@/shared/api/axios";
import type {
  AlertsAndUpcomingResponse,
  ClassAnalyticsResponse,
  CourseDashboardFilterParams,
  CourseDashboardSummaryResponse,
  CurriculumAnalyticsResponse,
  TraineeAnalyticsResponse,
} from "../types/course-dashboard.types";

export const courseDashboardApi = {
  getSummary: async (params?: CourseDashboardFilterParams): Promise<CourseDashboardSummaryResponse> => {
    const cleanParams: Record<string, any> = {};
    if (params?.brandId) cleanParams.brandId = params.brandId;
    if (params?.technicalGroupId) cleanParams.technicalGroupId = params.technicalGroupId;
    if (params?.year) cleanParams.year = params.year;

    const response = await axiosInstance.get<CourseDashboardSummaryResponse>("/v1/course-dashboard/summary", {
      params: cleanParams,
    });
    return response.data;
  },

  getClassAnalytics: async (params?: CourseDashboardFilterParams): Promise<ClassAnalyticsResponse> => {
    const cleanParams: Record<string, any> = {};
    if (params?.brandId) cleanParams.brandId = params.brandId;
    if (params?.technicalGroupId) cleanParams.technicalGroupId = params.technicalGroupId;
    if (params?.year) cleanParams.year = params.year;

    const response = await axiosInstance.get<ClassAnalyticsResponse>("/v1/course-dashboard/class-analytics", {
      params: cleanParams,
    });
    return response.data;
  },

  getCurriculumAnalytics: async (technicalGroupId?: number | null): Promise<CurriculumAnalyticsResponse> => {
    const cleanParams: Record<string, any> = {};
    if (technicalGroupId) cleanParams.technicalGroupId = technicalGroupId;

    const response = await axiosInstance.get<CurriculumAnalyticsResponse>("/v1/course-dashboard/curriculum-analytics", {
      params: cleanParams,
    });
    return response.data;
  },

  getTraineeAnalytics: async (params?: CourseDashboardFilterParams): Promise<TraineeAnalyticsResponse> => {
    const cleanParams: Record<string, any> = {};
    if (params?.brandId) cleanParams.brandId = params.brandId;
    if (params?.technicalGroupId) cleanParams.technicalGroupId = params.technicalGroupId;
    if (params?.classId) cleanParams.classId = params.classId;
    if (params?.year) cleanParams.year = params.year;

    const response = await axiosInstance.get<TraineeAnalyticsResponse>("/v1/course-dashboard/trainee-analytics", {
      params: cleanParams,
    });
    return response.data;
  },

  getAlertsAndUpcoming: async (brandId?: number | null, limit: number = 5): Promise<AlertsAndUpcomingResponse> => {
    const cleanParams: Record<string, any> = { limit };
    if (brandId) cleanParams.brandId = brandId;

    const response = await axiosInstance.get<AlertsAndUpcomingResponse>("/v1/course-dashboard/alerts-and-upcoming", {
      params: cleanParams,
    });
    return response.data;
  },
};

