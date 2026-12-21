import type { CourseOutcome } from "../../api/interview-template.api";
import axiosInstance from "@/shared/api/axios";

export type AuditDifficulty = "EASY" | "MEDIUM" | "HARD";
export type AuditLanguage = "ENGLISH" | "VIETNAMESE" | "JAPANESE";
export interface AuditSource { moduleId: string; moduleTitle: string; lessonId: string; lessonTitle: string }
export interface AuditQuestion { question: string; suggestedAnswer: string; difficulty: AuditDifficulty; sources: AuditSource[] }
export interface AuditSet { id: string; courseId: string; courseTitle: string; title: string; questions: AuditQuestion[]; version: number; updatedAt: string }

export const auditApi = {
  async suggestOutcomes(id: string) {
    return (await axiosInstance.post<CourseOutcome[]>(`/v1/course-audits/${id}/outcomes`)).data;
  },
  async list() { return (await axiosInstance.get<AuditSet[]>("/v1/course-audits")).data; },
  async generate(request: { courseId: string; moduleIds: string[]; lessonIds?: string[]; count: number; difficulty: AuditDifficulty; outputLanguage: AuditLanguage }) {
    return (await axiosInstance.post<{ questions: AuditQuestion[] }>("/v1/course-audits/generate", request)).data.questions;
  },
  async create(request: { requestId: string; courseId: string; title: string; questions: AuditQuestion[] }) {
    return (await axiosInstance.post<AuditSet>("/v1/course-audits", request)).data;
  },
  async update(set: AuditSet) {
    return (await axiosInstance.put<AuditSet>(`/v1/course-audits/${set.id}`, { title: set.title, questions: set.questions, expectedVersion: set.version })).data;
  },
  async remove(id: string) { await axiosInstance.delete(`/v1/course-audits/${id}`); },
};
