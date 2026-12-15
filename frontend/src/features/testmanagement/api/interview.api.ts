import axiosInstance from "@/shared/api/axios";

export interface InterviewParticipant {
  key: string;
  userId: number | null;
  participantId: string | null;
}

export interface InterviewSession {
  id: string;
  departmentId: number | null;
  templateId?: string | null;
  candidate: InterviewParticipant;
  contactName?: string | null;
  status: string;
  createdAt: string;
  startedAt: string | null;
  endedAt: string | null;
  plannedStartAt: string | null;
  plannedEndAt: string | null;
  history: { sequenceNumber: number; fromStatus: string | null; toStatus: string; changedAt: string; actor: InterviewParticipant; reason: string | null }[];
}

export interface InterviewPage {
  content: InterviewSession[];
  number: number;
  totalPages: number;
  totalElements: number;
}

export interface InterviewScheduleRow {
  id: string;
  kind: "GUEST" | "INDIVIDUAL" | "LEGACY";
  start: string | null;
  end: string | null;
  participants: number;
  guestLinkId: string | null;
}

export interface InterviewContact {
  candidateName: string;
  candidateEmail: string;
}

export interface InterviewSchedule {
  plannedStartAt: string;
  plannedEndAt: string;
}

export type InterviewBatchCandidate = InterviewContact & InterviewSchedule & { templateId: string } &
  { departmentId: number } &
  ({ userId: number; participantId?: never } | { participantId: string; userId?: never });

const path = "/v1/interviews";

export const interviewApi = {
  schedules: async (page: number, status: string) =>
    (await axiosInstance.get<{ content: InterviewScheduleRow[]; totalElements: number; totalPages: number }>(`${path}/schedules`, { params: { page, size: 10, status: status || undefined } })).data,
  scheduleSessions: async (id: string) =>
    (await axiosInstance.get<InterviewSession[]>(`${path}/schedules/${id}/sessions`)).data,
  renewGuestLink: async (id: string) =>
    (await axiosInstance.post<{ url: string }>(`${path}/guest-links/${id}/renew`)).data,
  createGuestLink: async (body: InterviewSchedule & { departmentId?: number; templateId: string; capacity: number }) =>
    (await axiosInstance.post<{ url: string }>(`${path}/guest-links`, body)).data,
  joinGuestLink: async (body: { token: string; name: string; email: string }) =>
    (await axiosInstance.post<{ sessionId: string }>(`${path}/guest-links/join`, body)).data,
  createBatch: async (candidates: InterviewBatchCandidate[]) =>
    (await axiosInstance.post<{ results: { userId: number | null; participantId?: string | null; status: "CREATED" | "SKIPPED" | "FAILED"; message: string | null }[] }>(`${path}/batch`, { candidates })).data,
  list: async (page: number, status: string) =>
    (await axiosInstance.get<InterviewPage>(path, { params: { page, size: 10, status: status || undefined } })).data,
  get: async (id: string) => (await axiosInstance.get<InterviewSession>(`${path}/${id}`)).data,
  create: async (body: InterviewContact & InterviewSchedule & { departmentId: number; userId?: number; participantId?: string }) =>
    (await axiosInstance.post<InterviewSession>(path, body)).data,
  reschedule: async (id: string, body: InterviewSchedule & Partial<InterviewContact>) =>
    (await axiosInstance.put<InterviewSession>(`${path}/${id}/schedule`, body)).data,
  cancel: async (id: string, body: { reason?: string } & Partial<InterviewContact>) =>
    (await axiosInstance.post<InterviewSession>(`${path}/${id}/cancel`, body)).data,
};
