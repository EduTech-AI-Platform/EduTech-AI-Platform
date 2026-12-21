import axiosInstance from "@/shared/api/axios";
import type {
  ClassMilestoneRequest,
  ClassMilestoneResponse,
} from "../types/calendar.types";

export interface ClassMilestoneOverviewResponse {
  classId: number;
  classCode: string;
  className: string;
  classStatus?: string;
  actualStartDate?: string;
  actualEndDate?: string;
  earlyGraduatedDate?: string;
  topicMarkWeight?: number;
  disciplinePointWeight?: number;
  bonusPointWeight?: number;
  penaltyPointWeight?: number;
  hasNoAllocationNeeds?: boolean;
  totalWeightedNumber?: number;
  milestones: ClassMilestoneResponse[];
  hasActiveCalendar?: boolean;
  calendarVersionName?: string;
}

export interface ClassOperatingInfoUpdateRequest {
  actualEndDate?: string;
  earlyGraduatedDate?: string;
  topicMarkWeight?: number;
  disciplinePointWeight?: number;
  bonusPointWeight?: number;
  penaltyPointWeight?: number;
  hasNoAllocationNeeds?: boolean;
}

export const classMilestoneQueryKeys = {
  all: ["class-milestones"] as const,
  overview: (classId: number) => ["class-milestones", "overview", classId] as const,
};

export const classMilestoneApi = {
  getOverview: async (classId: number): Promise<ClassMilestoneOverviewResponse> => {
    const { data } = await axiosInstance.get<ClassMilestoneOverviewResponse>(
      `/v1/training-classes/${classId}/milestones`
    );
    return data;
  },

  previewMilestones: async (
    classId: number,
    milestones: ClassMilestoneRequest[]
  ): Promise<ClassMilestoneOverviewResponse> => {
    const { data } = await axiosInstance.post<ClassMilestoneOverviewResponse>(
      `/v1/training-classes/${classId}/milestones/preview`,
      { milestones }
    );
    return data;
  },

  updateMilestones: async (
    classId: number,
    milestones: ClassMilestoneRequest[]
  ): Promise<ClassMilestoneOverviewResponse> => {
    const { data } = await axiosInstance.put<ClassMilestoneOverviewResponse>(
      `/v1/training-classes/${classId}/milestones`,
      { milestones }
    );
    return data;
  },

  updateOperatingInfo: async (
    classId: number,
    payload: ClassOperatingInfoUpdateRequest
  ): Promise<ClassMilestoneOverviewResponse> => {
    const { data } = await axiosInstance.put<ClassMilestoneOverviewResponse>(
      `/v1/training-classes/${classId}/operating-info`,
      payload
    );
    return data;
  },
};
