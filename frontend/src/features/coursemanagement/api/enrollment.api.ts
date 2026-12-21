// ponytail: minimal API client relying on createBaseApiService + roster extension
import { createBaseApiService } from "@/shared/api/base-service.api";
import axiosInstance from "@/shared/api/axios";
import type { PageResponse } from "@/shared/types/common/pageable";
import type { EnrollmentDTO, EnrollmentFilterDTO, ClassTraineeRosterDTO, EnrollmentStatus } from "../types/enrollment.types";

const baseApi = createBaseApiService<EnrollmentDTO, EnrollmentFilterDTO>({
  path: "/v1/enrollment",
});

export const enrollmentQueryKeys = {
  all: ["enrollment"] as const,
  roster: (classId: number, params?: Record<string, unknown>) =>
    ["enrollment", "roster", classId, params] as const,
};

export const enrollmentApi = {
  ...baseApi,
  getRoster: async (params: {
    trainingClassId: number;
    status?: string;
    search?: string;
    page?: number;
    size?: number;
    sort?: string;
  }): Promise<PageResponse<ClassTraineeRosterDTO>> => {
    const res = await axiosInstance.get<PageResponse<ClassTraineeRosterDTO>>("/v1/enrollment/roster", { params });
    return res.data;
  },
  changeEnrollmentStatus: async (
    enrollmentId: number,
    data: {
      status: EnrollmentStatus | string;
      statusReason?: string | null;
      endedDate?: string | null;
    }
  ): Promise<EnrollmentDTO> => {
    const res = await axiosInstance.patch<EnrollmentDTO>(`/v1/enrollment/${enrollmentId}/status`, data);
    return res.data;
  },
  updateStatus: async (
    id: number,
    payload: {
      status: EnrollmentStatus;
      statusReason?: string | null;
      endedDate?: string | null;
    }
  ): Promise<EnrollmentDTO> => {
    const res = await axiosInstance.patch<EnrollmentDTO>(`/v1/enrollment/${id}/status`, payload);
    return res.data;
  },
  transferClass: async (
    id: number,
    payload: {
      targetClassId: number;
      transferDate: string;
      reason?: string | null;
    }
  ): Promise<EnrollmentDTO> => {
    const res = await axiosInstance.post<EnrollmentDTO>(`/v1/enrollment/${id}/transfer`, payload);
    return res.data;
  },
};