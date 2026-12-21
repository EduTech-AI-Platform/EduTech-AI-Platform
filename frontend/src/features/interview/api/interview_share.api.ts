import axios from "axios";
import http from "@/shared/api/axios";
import type { Rank, TranscriptSegment, MediaItem } from "./interview_http.api";

export type ResultShareState = "NOT_SHARED" | "SENDING" | "SHARED" | "MAIL_FAILED" | "EXPIRED";
export const SHARE_LABEL: Record<ResultShareState, string> = {
  NOT_SHARED: "Not shared", SENDING: "Sending", SHARED: "Shared", MAIL_FAILED: "Mail failed", EXPIRED: "Expired",
};
/** Khi chưa chia sẻ, {@code recipientEmail} là địa chỉ sẽ nhận; null nếu buổi không có email ứng viên. */
export interface ResultShare {
  delivery?: "DISABLED" | "MANUAL" | "AFTER_APPROVAL";
  history?: { sharedAt: string | null; expiresAt: string | null; revokedAt: string | null; state: string }[];
  state: ResultShareState; recipientEmail: string | null; sharedAt: string | null; expiresAt: string | null }
export interface CandidateResult {
  candidateName: string | null; title: string; interviewedAt: string | null; score100: number | null; rank: Rank | null; reviewedByInterviewer: boolean | null; summary: string | null;
  purpose?: string; targetLevel?: string; pdfAllowed?: boolean;
  transcript?: TranscriptSegment[];
  replay?: { media: MediaItem[]; expiresAt: string; download: boolean };
  criteria: { demonstratedLevel?: string; name: string; score: number | null; maxScore: number }[]; strengths: string[]; improvements: string[]; expiresAt: string;
}
export interface ResultShareGateway {
  preview?(id: string): Promise<CandidateResult>;
  get(id: string): Promise<ResultShare>;
  share(id: string): Promise<ResultShare>;
  stop(id: string): Promise<ResultShare>;
  /** Ứng viên mở link, không đăng nhập. */
  open(token: string): Promise<CandidateResult>;
}

const TIMEOUT = 15000;
const sharePath = (id: string) => `/v1/interviews/${id}/result-share`;
// Client riêng không gắn phiên đăng nhập: token hết hạn của người khác trên cùng trình duyệt không được làm hỏng link của ứng viên.
const publicClient = axios.create({ withCredentials: true, baseURL: import.meta.env.VITE_API_URL || "/api" });

export function createResultShareGateway(): ResultShareGateway {
  return {
    preview: async id => (await http.get<CandidateResult>(sharePath(id) + "/preview", { timeout: TIMEOUT })).data,
    get: async id => (await http.get<ResultShare>(sharePath(id), { timeout: TIMEOUT })).data,
    share: async id => (await http.post<ResultShare>(sharePath(id), undefined, { timeout: TIMEOUT })).data,
    stop: async id => (await http.delete<ResultShare>(sharePath(id), { timeout: TIMEOUT })).data,
    open: async token => (await publicClient.post<CandidateResult>("/v1/interviews/candidate/result", { token }, { timeout: TIMEOUT })).data,
  };
}

/** Ngày theo giờ Việt Nam, giống mail gửi cho ứng viên. */
export const shareDay = (value: string) =>
  new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "Asia/Ho_Chi_Minh" }).format(new Date(value));
