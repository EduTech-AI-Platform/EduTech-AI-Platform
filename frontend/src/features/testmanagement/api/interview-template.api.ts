import type { VoiceProvider, AvatarProvider, InterviewMode, InterviewPurpose } from "@/features/interviewmanagement/types/interview.types";
import axiosInstance from "@/shared/api/axios";
import type { InterviewQuestion } from "../pages/interview-questions/interview-api";

export interface CourseOutcome {
  moduleId: string;
  moduleTitle?: string;
  bloomLevel: "REMEMBER" | "UNDERSTAND" | "APPLY" | "ANALYZE" | "EVALUATE" | "CREATE";
  description: string;
  weight: number;
}

export interface InterviewDefaults {
  purpose?: InterviewPurpose;
  outcomes?: CourseOutcome[] | null;
  outcomesApproved?: boolean;
  rubricId?: string | null;
  targetLevel?: import("../utils/interview_target_levels").InterviewTargetLevel | null;
  recordingPolicyId?: string | null;
}

export interface InterviewTemplate extends InterviewDefaults {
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
  interviewMode?: InterviewMode;
  languages?: string;
  voiceProvider?: VoiceProvider;
  avatarProvider?: AvatarProvider;
}

export interface PressureProfile {
  id: string;
  code: string;
  name: string;
  silencePromptSeconds: number;
  answerLimitSeconds: number;
  maxQuestionRepeats: number;
}

export interface InterviewTemplateInput extends InterviewDefaults {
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
  interviewMode?: InterviewMode;
  languages?: string;
  voiceProvider?: VoiceProvider;
  avatarProvider?: AvatarProvider;
}

export interface InterviewTemplatePage {
  content: InterviewTemplate[];
  number: number;
  totalPages: number;
  totalElements: number;
}

const path = "/v1/interview-templates";

export const interviewTemplateApi = {
  async estimateCredit(params: { questionCount: number; durationMinutes: number; voiceProvider: VoiceProvider; avatarProvider: AvatarProvider }) {
    return (await axiosInstance.get<{ reservedUsd: number }>("/v1/interviewer-settings/ai/credits/estimate", { params })).data;
  },
  async list(page: number, filters?: { search?: string; departmentId?: number }) {
    return (
      await axiosInstance.get<InterviewTemplatePage>(path, {
        params: { page, size: 10, search: filters?.search?.trim() || undefined, departmentId: filters?.departmentId },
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
