import axiosInstance from "@/shared/api/axios";
import type { InterviewQuestion } from "../pages/interview-questions/interview-api";

export interface InterviewTemplate {
  id: string;
  name: string;
  topic: string;
  durationMinutes: number;
  departmentId: number;
  setId: string;
  setTitle: string;
  setUpdatedAt: string;
  questionCount: number;
  questions: (InterviewQuestion & { required: boolean })[];
  archived: boolean;
  version: number;
  pressureProfileId?: string;
  pressureProfileName?: string;
}

export interface PressureProfile {
  id: string;
  code: string;
  name: string;
  silencePromptSeconds: number;
  answerLimitSeconds: number;
  maxQuestionRepeats: number;
}

export interface InterviewTemplateInput {
  name: string;
  topic: string;
  durationMinutes: number;
  departmentId: number;
  setId: string;
  expectedSetUpdatedAt: string;
  questionCount: number;
  requiredIndexes: number[];
  version?: number;
  pressureProfileId?: string;
}

export interface InterviewTemplatePage {
  content: InterviewTemplate[];
  number: number;
  totalPages: number;
  totalElements: number;
}

const path = "/v1/interview-templates";

export const interviewTemplateApi = {
  async list(page: number) {
    return (
      await axiosInstance.get<InterviewTemplatePage>(path, {
        params: { page, size: 10 },
      })
    ).data;
  },
  async get(id: string) {
    return (await axiosInstance.get<InterviewTemplate>(`${path}/${id}`)).data;
  },
  async create(data: InterviewTemplateInput) {
    return (await axiosInstance.post<InterviewTemplate>(path, data)).data;
  },
  async update(id: string, data: InterviewTemplateInput) {
    return (await axiosInstance.put<InterviewTemplate>(`${path}/${id}`, data))
      .data;
  },
  async pressureProfiles() {
    return (
      await axiosInstance.get<PressureProfile[]>("/v1/interviews/pressure-profiles")
    ).data;
  },
  async archive(id: string) {
    await axiosInstance.post(`${path}/${id}/archive`);
  },
};
