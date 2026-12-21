import http from "@/shared/api/axios";
import type { ReportFormat, ReportGroup } from "@/shared/components/report";
import { interviewError, type InterviewStatus, type Rank } from "./interview_http.api";
import type { ResultShareState } from "./interview_share.api";

/** Báo cáo kết quả phỏng vấn. Điểm và xếp hạng là null khi report chưa được duyệt. */
export interface InterviewResult {
  sessionId: string; candidateName: string | null; candidateEmail: string | null; position: string | null; departmentId: number | null;
  status: InterviewStatus; score100: number | null; rank: Rank | null; finishedAt: string | null;
  /** null khi report chưa duyệt. */
  resultShare: ResultShareState | null;
}
export interface InterviewResultPage { content: InterviewResult[]; totalElements: number; totalPages: number; number: number }
export interface InterviewResultCriteria {
  departmentId?: number; position?: string; status?: InterviewStatus; rank?: Rank; finishedFrom?: string; finishedTo?: string; search?: string;
}
export interface InterviewResultSummary {
  total: number; approved: number; pendingReview: number; rejected: number; averageScore: number | null; generatedAt: string;
  statuses: ReportGroup[]; positions: ReportGroup[]; ranks: ReportGroup[];
}
export interface InterviewResultOptions { departments: { id: number; label: string }[]; positions: string[] }
export type InterviewResultView = "DETAIL" | "POSITION" | "RANK" | "STATUS";
export interface InterviewResultExport { criteria: InterviewResultCriteria; kind: InterviewResultView; format: ReportFormat; fields: string[] }

export interface InterviewResultsGateway {
  options(signal?: AbortSignal): Promise<InterviewResultOptions>;
  preview(criteria: InterviewResultCriteria, page: number, signal?: AbortSignal): Promise<InterviewResultPage>;
  summary(criteria: InterviewResultCriteria, signal?: AbortSignal): Promise<InterviewResultSummary>;
  download(request: InterviewResultExport): Promise<Blob>;
}

const BASE = "/v1/interviews/reports/results";
const PAGE_SIZE = 20;

/** Khi tải file, lỗi từ server cũng về dạng Blob: đọc lại thành JSON để lấy đúng thông báo. */
async function downloadError(error: unknown): Promise<Error> {
  const response = (error as { response?: { data?: unknown } })?.response;
  if (response?.data instanceof Blob) {
    const data: unknown = await response.data.text().then(text => JSON.parse(text)).catch(() => undefined);
    return new Error(interviewError({ response: { data } }));
  }
  return new Error(interviewError(error));
}

export function createInterviewResultsGateway(): InterviewResultsGateway {
  return {
    options: async signal => (await http.get<InterviewResultOptions>(`${BASE}/options`, { signal })).data,
    preview: async (criteria, page, signal) =>
      (await http.post<InterviewResultPage>(`${BASE}/preview`, criteria, { params: { page, size: PAGE_SIZE }, signal })).data,
    summary: async (criteria, signal) => (await http.post<InterviewResultSummary>(`${BASE}/summary`, criteria, { signal })).data,
    async download(request) {
      try { return (await http.post<Blob>(`${BASE}/export`, request, { responseType: "blob" })).data; }
      catch (error) { throw await downloadError(error); }
    },
  };
}
