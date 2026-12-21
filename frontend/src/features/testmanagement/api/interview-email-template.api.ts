import axiosInstance from "@/shared/api/axios";

export interface EmailTemplateVersion {
  version: number;
  subject: string;
  body: string;
  createdAt: string;
  createdBy: string;
  archivedAt?: string | null;
}

export interface EmailTemplateContent { subject: string; body: string }
export interface ActiveEmailTemplate { version: number | null; activatedAt: string | null; activatedBy: string | null }

const path = "/v1/interview-email-templates";
export const interviewEmailTemplateApi = {
  versions: async (variant: number) => (await axiosInstance.get<EmailTemplateVersion[]>(`${path}/${variant}/versions`)).data,
  active: async (variant: number) => (await axiosInstance.get<ActiveEmailTemplate>(`${path}/${variant}/active`)).data,
  save: async (variant: number, content: EmailTemplateContent) => (await axiosInstance.post<EmailTemplateVersion>(`${path}/${variant}/versions`, content)).data,
  preview: async (variant: number, content: EmailTemplateContent) => (await axiosInstance.post<{ subject: string; body: string }>(`${path}/${variant}/preview`, content)).data,
  activate: async (variant: number, version: number) => (await axiosInstance.post<EmailTemplateVersion>(`${path}/${variant}/versions/${version}/activate`)).data,
  archive: async (variant: number, version: number) => { await axiosInstance.post(`${path}/${variant}/versions/${version}/archive`); },
};
