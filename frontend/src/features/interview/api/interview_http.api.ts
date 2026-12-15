import http from "@/shared/api/axios";
import { createRubricHttpGateway } from "@/features/testmanagement/api/rubric_http.api";

export type InterviewStatus = "INVITED" | "READY" | "IN_PROGRESS" | "REPORTING" | "REPORT_FAILED" | "PENDING_REVIEW" | "APPROVED" | "REJECTED"
  | "EXPIRED" | "CANCELLED" | "ABANDONED" | "FAILED";
export type Rank = "Beginner" | "Intermediate" | "Experienced" | "Proficient";

export interface RubricLevelSnapshot { label: string; min: number; max: number; description: string }
export interface RubricCriterionSnapshot { key: string; name: string; description: string; maxScore: number; levels: RubricLevelSnapshot[] }
export interface RubricSnapshot { rubric: string; version: number; title: string; criteria: RubricCriterionSnapshot[] }
export interface Evidence { quote: string; startMs?: number | null }
export interface CriterionScore { key: string; score: number; levelLabel?: string | null; rationale: string; evidence: Evidence[] }
export interface AiReport { criteria: CriterionScore[]; summary: string; strengths: string[]; concerns: string[]; language?: string | null; notes: string[] }
export interface TranscriptSegment { speaker: "INTERVIEWER" | "CANDIDATE" | "OTHER"; startMs: number; endMs: number; text: string }
export interface MediaItem { kind: "AUDIO" | "VIDEO"; url: string; mimeType: string; durationMs?: number | null; sizeBytes?: number | null }

/** GET /interviews/{id}/report. Người không tạo buổi (owner=false) chỉ nhận trạng thái và kết quả đã duyệt. */
export interface InterviewReport {
  sessionId: string;
  status: InterviewStatus;
  owner: boolean;
  reportStatus: "QUEUED" | "RUNNING" | "DONE" | "FAILED" | null;
  lastError: string | null;
  model: string | null;
  generatedAt: string | null;
  version: number | null;
  language: string | null;
  rubric: RubricSnapshot | null;
  ai: AiReport | null;
  review: AiReport | null;
  transcript: TranscriptSegment[] | null;
  media?: MediaItem[] | null;
  score100: number | null;
  rank: Rank | null;
  decidedAt: string | null;
  /** Hệ thống duyệt ngay sau khi AI chấm; người tạo mở lại được. */
  autoApproved: boolean;
}

export interface ReviewBody { expectedVersion: number; criteria: CriterionScore[]; summary: string; strengths: string[]; concerns: string[] }
export interface CompletionBody { endedAt: string; language: "vi" | "en"; transcript: TranscriptSegment[]; media: MediaItem[] }
export interface InterviewRubricOption { id: string; title: string; criteriaCount: number }

export interface InterviewReportGateway {
  getReport(id: string): Promise<InterviewReport>;
  listInterviewRubrics(): Promise<InterviewRubricOption[]>;
  attachRubric(id: string, rubricId: string): Promise<void>;
  saveReview(id: string, body: ReviewBody): Promise<InterviewReport>;
  approve(id: string): Promise<InterviewReport>;
  reject(id: string, reason: string): Promise<InterviewReport>;
  reopen(id: string): Promise<InterviewReport>;
  retry(id: string): Promise<void>;
  devStart(id: string): Promise<void>;
  complete(id: string, body: CompletionBody): Promise<void>;
}

const BASE = "/v1/interviews";
const TIMEOUT = 15000;

export function createInterviewHttpGateway(): InterviewReportGateway {
  return {
    async getReport(id) {
      return (await http.get<InterviewReport>(`${BASE}/${id}/report`, { timeout: TIMEOUT })).data;
    },
    async listInterviewRubrics() {
      // Thư viện rubric ở assessment-service; chỉ rubric loại Interview còn hoạt động mới gắn được.
      const rubrics = await createRubricHttpGateway().list();
      return rubrics.filter(item => item.kind === "INTERVIEW" && !item.archived)
        .map(item => ({ id: item.id, title: item.versions[0]?.title ?? "Untitled rubric", criteriaCount: item.versions[0]?.criteria.length ?? 0 }));
    },
    async attachRubric(id, rubricId) {
      await http.put(`${BASE}/${id}/rubric`, { rubricId }, { timeout: 30000 });
    },
    async saveReview(id, body) {
      return (await http.put<InterviewReport>(`${BASE}/${id}/report`, body, { timeout: TIMEOUT })).data;
    },
    async approve(id) {
      return (await http.post<InterviewReport>(`${BASE}/${id}/approve`, undefined, { timeout: TIMEOUT })).data;
    },
    async reject(id, reason) {
      return (await http.post<InterviewReport>(`${BASE}/${id}/reject`, { reason }, { timeout: TIMEOUT })).data;
    },
    async reopen(id) {
      return (await http.post<InterviewReport>(`${BASE}/${id}/reopen`, undefined, { timeout: TIMEOUT })).data;
    },
    async retry(id) {
      await http.post(`${BASE}/${id}/report/retry`, undefined, { timeout: TIMEOUT });
    },
    async devStart(id) {
      await http.post(`${BASE}/${id}/dev/start`, undefined, { timeout: TIMEOUT });
    },
    async complete(id, body) {
      await http.post(`${BASE}/${id}/completion`, body, { timeout: TIMEOUT });
    },
  };
}

/** Lỗi từ interview-service: { message } hoặc { errors: { field: [..] } }. */
export function interviewError(error: unknown): string {
  const data = (error as { response?: { data?: { message?: string; errors?: Record<string, string[]> } } })?.response?.data;
  if (data?.errors) return Object.entries(data.errors).map(([field, messages]) => `${field}: ${messages.join(", ")}`).join("; ");
  return data?.message ?? "The interview service could not be reached. Try again.";
}

const HUNDRED = 100;
/** Giống server: tổng / tổng tối đa × 100, 2 chữ số; ≤25 Beginner, ≤50 Intermediate, ≤75 Experienced, còn lại Proficient. */
export function score100(total: number, maxTotal: number): number {
  return maxTotal > 0 ? Math.round((total * HUNDRED * 100) / maxTotal) / 100 : 0;
}
export function rankOf(score: number): Rank {
  if (score <= 25) return "Beginner";
  if (score <= 50) return "Intermediate";
  if (score <= 75) return "Experienced";
  return "Proficient";
}
export function formatMs(ms?: number | null): string {
  if (ms === undefined || ms === null) return "--:--";
  const seconds = Math.floor(ms / 1000);
  const hours = Math.floor(seconds / 3600);
  const mm = String(Math.floor((seconds % 3600) / 60)).padStart(2, "0");
  const ss = String(seconds % 60).padStart(2, "0");
  return hours ? `${hours}:${mm}:${ss}` : `${mm}:${ss}`;
}
