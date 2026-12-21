import { createBaseApiService } from "@/shared/api/base-service.api";
import axiosInstance from "@/shared/api/axios";
import type { ImportResult } from "@/shared/types";
import type { Pagination } from "@/shared/types/common/pageable";
import type {
  ClassStaffDTO,
  ClassStaffRequestDTO,
  ClassStatus,
  TrainingClassCreateDTO,
  TrainingClassDetailDTO,
  TrainingClassFilterDTO,
  TrainingClassSummaryDTO,
  TrainingClassUpdateDTO,
} from "../types/training-class.types";

const baseTrainingClassService = createBaseApiService<
  TrainingClassSummaryDTO,
  TrainingClassFilterDTO
>({ path: "/v1/training-classes" });

export const trainingClassQueryKeys = {
  all: ["training-classes"] as const,
  lists: ["training-classes", "list"] as const,
  list: (pagination: Pagination, search = "", filter: TrainingClassFilterDTO = {}) =>
    ["training-classes", "list", pagination, search, filter] as const,
  detail: (id: number) => ["training-classes", "detail", id] as const,
  staffs: (id: number) => ["training-classes", "staffs", id] as const,

};

function toUpdateRequest(payload: TrainingClassUpdateDTO): TrainingClassUpdateDTO {
  return {
    location: payload.location,
    programId: payload.programId,
    code: payload.code,
    name: payload.name,
    academyBrandId: payload.academyBrandId,
    traineeTypeId: payload.traineeTypeId,
    departmentId: payload.departmentId,
    trainingFormatId: payload.trainingFormatId,
    deliveryTypeId: payload.deliveryTypeId,
    skillId: payload.skillId,
    plannedTraineeCount: payload.plannedTraineeCount,
    plannedRevenue: payload.plannedRevenue,
    globalSe: payload.globalSe,
    jobRecommendation: payload.jobRecommendation,
    salaryPaid: payload.salaryPaid,
    keyProgram: payload.keyProgram,
    scope: payload.scope,
    subjectType: payload.subjectType,
    expectedStartDate: payload.expectedStartDate,
    expectedEndDate: payload.expectedEndDate,
    actualStartDate: payload.actualStartDate,
    actualEndDate: payload.actualEndDate,
    earlyGraduatedDate: payload.earlyGraduatedDate,
    note: payload.note,
    isActive: payload.isActive,
  };
}

export const trainingClassApi = {
  getPage: baseTrainingClassService.getPage,

  createClass: async (payload: TrainingClassCreateDTO): Promise<TrainingClassDetailDTO> => {
    const response = await axiosInstance.post<TrainingClassDetailDTO>("/v1/training-classes", {
      ...toUpdateRequest(payload),
      programId: payload.programId,
    });
    return response.data;
  },

  deleteClass: async (id: number | string): Promise<void> => {
    await axiosInstance.delete(`/v1/training-classes/${id}`);
  },

  getById: async (id: number | string): Promise<TrainingClassDetailDTO> => {
    const response = await axiosInstance.get<TrainingClassDetailDTO>(
      `/v1/training-classes/${id}`,
    );
    return response.data;
  },

  updateClass: async (
    id: number | string,
    payload: TrainingClassUpdateDTO,
  ): Promise<TrainingClassDetailDTO> => {
    const response = await axiosInstance.put<TrainingClassDetailDTO>(
      `/v1/training-classes/${id}`,
      toUpdateRequest(payload),
    );
    return response.data;
  },

  changeStatus: async (
    id: number | string,
    status: ClassStatus,
  ): Promise<TrainingClassDetailDTO> => {
    const response = await axiosInstance.patch<TrainingClassDetailDTO>(
      `/v1/training-classes/${id}/status`,
      null,
      { params: { status } },
    );
    return response.data;
  },

  getClassStaffs: async (
    id: number | string,
  ): Promise<ClassStaffDTO[]> => {
    const response = await axiosInstance.get<ClassStaffDTO[]>(
      `/v1/training-classes/${id}/staffs`,
    );
    return response.data;
  },

  assignStaff: async (
    id: number | string,
    payload: ClassStaffRequestDTO,
  ): Promise<ClassStaffDTO> => {
    const response = await axiosInstance.post<ClassStaffDTO>(
      `/v1/training-classes/${id}/staffs`,
      payload,
    );
    return response.data;
  },

  removeStaff: async (
    id: number | string,
    staffId: number | string,
  ): Promise<void> => {
    await axiosInstance.delete(`/v1/training-classes/${id}/staffs/${staffId}`);
  },

  exportTrainees: async (
    classId: number | string,
    classCode?: string,
  ): Promise<void> => {
    const response = await axiosInstance.get(
      `/v1/training-classes/${classId}/trainees/export`,
      { responseType: "blob" },
    );
    const url = window.URL.createObjectURL(new Blob([response.data]));
    const link = document.createElement("a");
    link.href = url;
    link.setAttribute("download", `roster_${classCode || classId}.xlsx`);
    document.body.appendChild(link);
    link.click();
    link.remove();
    window.URL.revokeObjectURL(url);
  },

  importTrainees: async (
    classId: number | string,
    file: File,
  ): Promise<ImportResult> => {
    const formData = new FormData();
    formData.append("file", file);
    const response = await axiosInstance.post<ImportResult>(
      `/v1/training-classes/${classId}/trainees/import`,
      formData,
      {
        headers: { "Content-Type": "multipart/form-data" },
      },
    );
    return response.data;
  },

  downloadTraineeTemplate: async (): Promise<void> => {
    const response = await axiosInstance.get(
      "/v1/training-classes/trainees/template",
      { responseType: "blob" },
    );
    const url = window.URL.createObjectURL(new Blob([response.data]));
    const link = document.createElement("a");
    link.href = url;
    link.setAttribute("download", "trainee_import_template.xlsx");
    document.body.appendChild(link);
    link.click();
    link.remove();
    window.URL.revokeObjectURL(url);
  },
};
