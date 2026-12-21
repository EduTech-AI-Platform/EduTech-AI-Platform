import type { CompetenceEvidence, InterviewTargetLevel } from "@/features/testmanagement/utils/interview_target_levels";
import http from "@/shared/api/axios";
import { createRubricHttpGateway } from "@/features/testmanagement/api/rubric_http.api";

export type InterviewStatus = "INVITED" | "READY" | "IN_PROGRESS" | "REPORTING" | "REPORT_FAILED" | "PRACTICE_COMPLETED" | "PENDING_REVIEW" | "APPROVED" | "REJECTED"
  | "EXPIRED" | "CANCELLED" | "ABANDONED" | "FAILED";
export type Rank = "Beginner" | "Intermediate" | "Experienced" | "Proficient";

export interface RubricLevelSnapshot { label: string; min: number; max: number; description: string }
export interface RubricCriterionSnapshot { targetLevel?: InterviewTargetLevel | null; key: string; name: string; description: string; maxScore: number; levels: RubricLevelSnapshot[] }
export interface RubricSnapshot { rubric: string; version: number; title: string; criteria: RubricCriterionSnapshot[] }
export interface Evidence { quote: string; startMs?: number | null }
export interface CriterionScore extends CompetenceEvidence { key: string; score: number | null; levelLabel?: string | null; rationale: string; evidence: Evidence[] }
export interface AiReport { criteria: CriterionScore[]; summary: string; strengths: string[]; concerns: string[]; language?: string | null; notes: string[] }
export interface TranscriptSegment { speaker: "INTERVIEWER" | "CANDIDATE" | "OTHER"; startMs: number; endMs: number; text: string }
export interface MediaItem { offsetMs?: number | null; kind: "AUDIO" | "VIDEO"; url: string; mimeType: string; durationMs?: number | null; sizeBytes?: number | null }

/** GET /interviews/{id}/report. Người không tạo buổi (owner=false) chỉ nhận trạng thái và kết quả đã duyệt. */
export interface InterviewReport {
  purpose?: "TECHNICAL_INTERVIEW" | "MOCK_INTERVIEW" | "COURSE_AUDIT" | null;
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
  enterprise?: boolean;
  position?: string | null;
  targetLevel?: InterviewTargetLevel | null;
  interviewMode?: "ASSESSMENT" | "COACHING";
  recordingPolicy?: string;
  revisions?: { version: number; changedAt: string; reason: string; previousScores: string; updatedScores: string }[];
}

export interface ReviewBody { reason?: string; expectedVersion: number; criteria: CriterionScore[]; summary: string; strengths: string[]; concerns: string[] }
export interface CompletionBody { endedAt: string; language: "vi" | "en"; transcript: TranscriptSegment[]; media: MediaItem[] }
export interface InterviewSubject {
  candidateName: string | null;
  position: string | null;
  startedAt: string | null;
  candidateUserId?: number | null;
  history?: { sequenceNumber: number; toStatus: InterviewStatus; changedAt: string; reason: string | null }[];
}
export type InterviewRubricOption = import("../../interviewmanagement/types/interview.types").InterviewRubricOption;

export interface InterviewReportGateway {
  getReport(id: string): Promise<InterviewReport>;
  getSubject(id: string): Promise<InterviewSubject>;
  listInterviewRubrics(): Promise<InterviewRubricOption[]>;
  attachRubric(id: string, rubricId: string): Promise<void>;
  saveReview(id: string, body: ReviewBody): Promise<InterviewReport>;
  approve(id: string, expectedVersion?: number): Promise<InterviewReport>;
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
    async getSubject(id) {
      const session = (await http.get<{
        contactName: string | null; position: string | null; startedAt: string | null;
        candidate?: { userId: number | null } | null; history?: InterviewSubject["history"];
      }>(`${BASE}/${id}`, { timeout: TIMEOUT })).data;
      return {
        candidateName: session.contactName, position: session.position, startedAt: session.startedAt,
        candidateUserId: session.candidate?.userId, history: session.history,
      };
    },
    async listInterviewRubrics() {
      // Thư viện rubric ở assessment-service; chỉ rubric loại Interview còn hoạt động mới gắn được.
      const rubrics = await createRubricHttpGateway().list("INTERVIEW");
      return rubrics.filter(item => item.kind === "INTERVIEW" && !item.archived)
        .map(item => {
          const version = item.versions[0];
          const criteria = version?.criteria ?? [];
          const level = criteria[0]?.targetLevel;
          return {
            id: item.id, title: version?.title ?? "Untitled rubric", criteriaCount: criteria.length,
            version: item.publishedVersion, departmentId: item.departmentId,
            targetLevel: level && criteria.every(row => row.targetLevel === level && row.description.trim() && Number(row.points) > 0) ? level : null,
          };
        });
    },
    async attachRubric(id, rubricId) {
      await http.put(`${BASE}/${id}/rubric`, { rubricId }, { timeout: 30000 });
    },
    async saveReview(id, body) {
      return (await http.put<InterviewReport>(`${BASE}/${id}/report`, body, { timeout: TIMEOUT })).data;
    },
    async approve(id, expectedVersion) {
      return (await http.post<InterviewReport>(`${BASE}/${id}/approve`, undefined, { params: { expectedVersion }, timeout: TIMEOUT })).data;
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

export interface PendingReview {
  sessionId: string; candidateName: string | null; candidateEmail: string | null; endedAt: string | null; version: number | null;
  score100: number | null; rank: Rank | null; notes: string[]; edited: boolean;
  /** Tiêu chí AI không đủ bằng chứng để chấm (tính 0 điểm) và lý do. Bản interview-service cũ không gửi hai trường này. */
  criteriaCount?: number; unscored?: { name: string; reason: string }[];
}
export interface PendingReviewPage { content: PendingReview[]; totalElements: number; totalPages: number; number: number }
export type BulkApproveOutcome = "APPROVED" | "VERSION_CHANGED" | "NOT_PENDING" | "FORBIDDEN" | "NOT_FOUND";
export interface BulkApproveItemResult { sessionId: string; outcome: BulkApproveOutcome; message: string | null }
/** Buổi PV mà lượt chấm AI thất bại hẳn (REPORT_FAILED), kèm lý do. */
export interface FailedGrading { sessionId: string; candidateName: string | null; candidateEmail: string | null; endedAt: string | null; error: string | null }
export interface FailedGradingPage { content: FailedGrading[]; totalElements: number; totalPages: number; number: number }
export interface GradingNow { sessionId: string; candidateName: string | null; candidateEmail: string | null; endedAt: string | null }
export interface GradingNowPage { content: GradingNow[]; totalElements: number; totalPages: number; number: number }
export type BulkGradeOutcome = "QUEUED" | "VERSION_CHANGED" | "NOT_PENDING" | "NOT_FAILED" | "FORBIDDEN" | "NOT_FOUND";
export interface BulkGradeItemResult { sessionId: string; outcome: BulkGradeOutcome; message: string | null }
export interface PendingReviewGateway {
  listPending(page: number, size: number): Promise<PendingReviewPage>;
  /** Bắt AI chấm lại các báo cáo chờ duyệt (bỏ bản sửa tay); kết quả mới quay về chờ duyệt. */
  regradeMany(items: { sessionId: string; expectedVersion: number }[]): Promise<BulkGradeItemResult[]>;
  listFailed(page: number, size: number): Promise<FailedGradingPage>;
  /** Chấm lại các buổi chấm lỗi. */
  retryMany(sessionIds: string[]): Promise<BulkGradeItemResult[]>;
  /** Các buổi AI đang chấm; trang hỏi lại định kỳ (một request cho tất cả) đến khi chúng chấm xong. */
  listGrading(page: number, size: number): Promise<GradingNowPage>;
  /** Một request cho cả lô: server duyệt từng buổi riêng và trả kết quả theo đúng thứ tự. */
  approveMany(items: { sessionId: string; expectedVersion: number }[]): Promise<BulkApproveItemResult[]>;
}

export function createPendingReviewHttpGateway(): PendingReviewGateway {
  return {
    async listPending(page, size) {
      return (await http.get<PendingReviewPage>(`${BASE}/reports/pending`, { params: { page, size }, timeout: TIMEOUT })).data;
    },
    async approveMany(items) {
      return (await http.post<{ results: BulkApproveItemResult[] }>(`${BASE}/reports/approve`, { items }, { timeout: 60000 })).data.results;
    },
    async regradeMany(items) {
      return (await http.post<{ results: BulkGradeItemResult[] }>(`${BASE}/reports/regrade`, { items }, { timeout: 60000 })).data.results;
    },
    async listFailed(page, size) {
      return (await http.get<FailedGradingPage>(`${BASE}/reports/failed`, { params: { page, size }, timeout: TIMEOUT })).data;
    },
    async retryMany(sessionIds) {
      return (await http.post<{ results: BulkGradeItemResult[] }>(`${BASE}/reports/retry`, { sessionIds }, { timeout: 60000 })).data.results;
    },
    async listGrading(page, size) {
      return (await http.get<GradingNowPage>(`${BASE}/reports/grading`, { params: { page, size }, timeout: TIMEOUT })).data;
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
