import axiosInstance from "@/shared/api/axios";

export type Category = "THEORY" | "PROBLEM_SOLVING" | "CV_PROJECTS" | "EXPERIENCE" | "THINKING";
export type OutputLanguage = "ENGLISH" | "VIETNAMESE" | "JAPANESE";
export interface InterviewQuestion { category: Category; question: string; suggestedAnswer: string; id?: string; updatedAt?: string; revisionNumber?: number; difficulty?: "EASY" | "MEDIUM" | "HARD" }
export interface InterviewVersion { revisionNumber: number; content: string; explanation: string }
export interface InterviewSet { id: string; title: string; questions: InterviewQuestion[]; updatedAt: string }
export interface GenerationRequest {
  jdText?: string; cvText?: string; focus: string; categories: Category[];
  count: number; difficulty: string; additionalPrompt: string; outputLanguage: OutputLanguage;
  categoryCounts: Record<Category, number>;
}
export const interviewApi = {
  async generate(request: GenerationRequest, jdFile: File | null, cvFile: File | null) {
    const data = new FormData();
    data.append("request", new Blob([JSON.stringify(request)], { type: "application/json" }));
    if (jdFile) data.append("jdFile", jdFile);
    if (cvFile) data.append("cvFile", cvFile);
    return (await axiosInstance.post<{ questions: InterviewQuestion[] }>("/v1/interview-questions/generate", data, { headers: { "Content-Type": "multipart/form-data" } })).data.questions;
  },
  async list() { return (await axiosInstance.get<InterviewSet[]>("/v1/interview-sets")).data; },
  async create(title: string, questions: InterviewQuestion[], requestId: string) {
    return (await axiosInstance.post<InterviewSet>("/v1/interview-sets", { title, questions, requestId })).data;
  },
  async update(item: InterviewSet) {
    return (await axiosInstance.put<InterviewSet>(`/v1/interview-sets/${item.id}`, { title: item.title, questions: item.questions, expectedUpdatedAt: item.updatedAt })).data;
  },
  async remove(id: string) { await axiosInstance.delete(`/v1/interview-sets/${id}`); },
  async history(setId: string, questionId: string) {
    return (await axiosInstance.get<InterviewVersion[]>(`/v1/interview-sets/${setId}/questions/${questionId}/versions`)).data;
  },
  async restore(set: InterviewSet, question: InterviewQuestion, version: number) {
    return (await axiosInstance.post<InterviewSet>(`/v1/interview-sets/${set.id}/questions/${question.id}/versions/${version}/restore`, { expectedUpdatedAt: question.updatedAt, expectedSetUpdatedAt: set.updatedAt })).data;
  },
};
