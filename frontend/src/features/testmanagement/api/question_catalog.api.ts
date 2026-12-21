import { createBaseApiService } from "@/shared/api/base-service.api";
import axiosInstance from "@/shared/api/axios";
import type { FileFormat, Pagination } from "@/shared/types";
import type { PageResponse } from "@/shared/types/common/pageable";
import type { QuestionAnswersCommand, QuestionBankDTO, QuestionBankFilter, QuestionDTO, QuestionFilter, QuestionImportResult, QuestionOptionsCommand, QuestionTagDTO, QuestionTagFilter, QuestionTagGroupDTO, QuestionTagGroupFilter, QuestionVersionCommand } from "@/features/testmanagement/types";

export const questionTagGroupApi = createBaseApiService<QuestionTagGroupDTO, QuestionTagGroupFilter>({
  path: "/v1/question-tag-groups",
});

const questionTagBaseApi = createBaseApiService<QuestionTagDTO, QuestionTagFilter>({
  path: "/v1/question-tags",
});

export const questionTagApi = Object.assign({}, questionTagBaseApi, {
  activate: async (id: string, command: { expectedUpdatedAt?: string }): Promise<QuestionTagDTO> => {
    const response = await axiosInstance.post<QuestionTagDTO>(`/v1/question-tags/${id}/activate`, command);
    return response.data;
  },
  archive: async (id: string, command: { expectedUpdatedAt?: string }): Promise<QuestionTagDTO> => {
    const response = await axiosInstance.post<QuestionTagDTO>(`/v1/question-tags/${id}/archive`, command);
    return response.data;
  },
});

const questionBankBaseApi = createBaseApiService<QuestionBankDTO, QuestionBankFilter>({
  path: "/v1/question-banks",
});

export const questionBankApi = Object.assign({}, questionBankBaseApi, {
  checkTitleAvailable: async (title: string, excludeId?: string): Promise<boolean> => {
    const response = await axiosInstance.get<{ available: boolean }>("/v1/question-banks/check-title", {
      params: { title, excludeId },
    });
    return response.data.available;
  },
  getVisiblePage: async (pagination: Pagination, search?: string, filter?: QuestionBankFilter): Promise<PageResponse<QuestionBankDTO>> => {
    const { sort, ...rest } = pagination;
    const params = new URLSearchParams();
    Object.entries(rest).forEach(([key, value]) => {
      if (value !== undefined && value !== null) params.append(key, String(value));
    });
    if (sort) (Array.isArray(sort) ? sort : [sort]).forEach((value) => params.append("sort", value));
    if (search) params.append("search", search);
    Object.entries(filter ?? {}).forEach(([key, value]) => {
      if (value === undefined || value === null || value === "") return;
      if (Array.isArray(value)) value.forEach((item) => params.append(key, String(item)));
      else params.append(key, String(value));
    });
    const response = await axiosInstance.get<PageResponse<QuestionBankDTO>>("/v1/question-banks/visible", { params });
    return response.data;
  },
  archive: async (id: string, command: { expectedUpdatedAt?: string }): Promise<QuestionBankDTO> => {
    const response = await axiosInstance.post<QuestionBankDTO>(`/v1/question-banks/${id}/archive`, command);
    return response.data;
  },
  restore: async (id: string, command: { expectedUpdatedAt?: string }): Promise<QuestionBankDTO> => {
    const response = await axiosInstance.post<QuestionBankDTO>(`/v1/question-banks/${id}/restore`, command);
    return response.data;
  },
  publish: async (id: string, command: { expectedUpdatedAt?: string }): Promise<QuestionBankDTO> => {
    const response = await axiosInstance.post<QuestionBankDTO>(`/v1/question-banks/${id}/publish`, command);
    return response.data;
  },
  moveToDraft: async (id: string, command: { expectedUpdatedAt?: string }): Promise<QuestionBankDTO> => {
    const response = await axiosInstance.post<QuestionBankDTO>(`/v1/question-banks/${id}/draft`, command);
    return response.data;
  },
});

const questionBaseApi = createBaseApiService<QuestionDTO, QuestionFilter>({
  path: "/v1/questions",
});

export const questionApi = Object.assign({}, questionBaseApi, {
  generateWithAi: async (request: { bankId: string; topic: string; quizType?: NonNullable<QuestionDTO["quizType"]>; difficulty: NonNullable<QuestionDTO["difficulty"]>; count: number; learnerLevel: string; language: string; instructions: string; referenceText: string }): Promise<QuestionDTO[]> => {
    const response = await axiosInstance.post<QuestionDTO[]>("/v1/questions/ai-generate", request);
    return response.data;
  },
  countByBankIds: async (bankIds: string[]): Promise<Record<string, number>> => {
    const response = await axiosInstance.post<Record<string, number>>("/v1/questions/counts/by-bank", bankIds);
    return response.data;
  },
  getImportTemplate: async (type: "QUIZ" | "ESSAY" = "QUIZ"): Promise<Blob> => {
    const response = await axiosInstance.get<Blob>("/v1/questions/import-template", { params: { type }, responseType: "blob" });
    return response.data;
  },
  getCodingImportTemplate: async (): Promise<Blob> => {
    const response = await axiosInstance.get<Blob>("/v1/questions/coding-import-template", { responseType: "blob" });
    return response.data;
  },
  importQuestions: async (bankId: string, file: File): Promise<QuestionImportResult> => {
    const formData = new FormData();
    formData.append("file", file);
    const response = await axiosInstance.post<QuestionImportResult>("/v1/questions/import", formData, {
      params: { bankId },
      headers: { "Content-Type": "multipart/form-data" },
    });
    return response.data;
  },
  exportQuestions: async (filter: QuestionFilter = { ids: [] }, format: Extract<FileFormat, "EXCEL" | "CSV"> = "EXCEL"): Promise<Blob> => {
    const response = await axiosInstance.get<Blob>("/v1/questions/export", { params: { ...filter, format }, responseType: "blob" });
    return response.data;
  },
  createBatch: async (questions: QuestionDTO[]): Promise<QuestionDTO[]> => {
    const response = await axiosInstance.post<QuestionDTO[]>("/v1/questions/batch", questions);
    return response.data;
  },
  updateBatch: async (questions: QuestionDTO[]): Promise<QuestionDTO[]> => {
    const response = await axiosInstance.put<QuestionDTO[]>("/v1/questions/batch", questions);
    return response.data;
  },
  deleteVersioned: async (id: string, expectedUpdatedAt?: string): Promise<void> => {
    await axiosInstance.delete(`/v1/questions/${id}`, { params: { expectedUpdatedAt } });
  },
  setOptions: async (id: string, command: QuestionOptionsCommand): Promise<QuestionDTO> => {
    const response = await axiosInstance.put<QuestionDTO>(`/v1/questions/${id}/options`, command);
    return response.data;
  },
  setAnswers: async (id: string, command: QuestionAnswersCommand): Promise<QuestionDTO> => {
    const response = await axiosInstance.put<QuestionDTO>(`/v1/questions/${id}/answers`, command);
    return response.data;
  },
  archive: async (id: string, command: QuestionVersionCommand): Promise<QuestionDTO> => {
    const response = await axiosInstance.post<QuestionDTO>(`/v1/questions/${id}/archive`, command);
    return response.data;
  },
  restore: async (id: string, command: QuestionVersionCommand): Promise<QuestionDTO> => {
    const response = await axiosInstance.post<QuestionDTO>(`/v1/questions/${id}/restore`, command);
    return response.data;
  },
  getVersions: async (id: string): Promise<QuestionDTO[]> => {
    const response = await axiosInstance.get<QuestionDTO[]>(`/v1/questions/${id}/versions`);
    return response.data;
  },
  restoreVersion: async (id: string, versionNumber: number, command: QuestionVersionCommand): Promise<QuestionDTO> => {
    const response = await axiosInstance.post<QuestionDTO>(`/v1/questions/${id}/versions/${versionNumber}/restore`, command);
    return response.data;
  },
});
