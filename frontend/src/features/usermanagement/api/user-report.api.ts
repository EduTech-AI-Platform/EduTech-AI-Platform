import axios from "@/shared/api/axios";
import type { PageResponse } from "@/shared/types/common/pageable";
import type { UserReportCriteria, UserReportJob, UserReportKind, UserReportOptions, UserReportRow, UserReportSummary } from "../types/user-report";
const base = "/users/reports";
export const userReportApi = {
  options: async () => (await axios.get<UserReportOptions>(`${base}/options`)).data,
  preview: async (criteria: UserReportCriteria, page: number, size = 20) =>
    (await axios.post<PageResponse<UserReportRow>>(`${base}/preview`, criteria, { params: { page, size } })).data,
  summary: async (criteria: UserReportCriteria) => (await axios.post<UserReportSummary>(`${base}/summary`, criteria)).data,
  export: async (criteria: UserReportCriteria, kind: UserReportKind, key: string) =>
    (await axios.post<UserReportJob>(`${base}/exports`, { criteria, kind }, { headers: { "Idempotency-Key": key } })).data,
  history: async () => (await axios.get<UserReportJob[]>(`${base}/exports`)).data,
  download: async (id: number) => (await axios.get<Blob>(`${base}/exports/${id}/download`, { responseType: "blob" })).data,
};
