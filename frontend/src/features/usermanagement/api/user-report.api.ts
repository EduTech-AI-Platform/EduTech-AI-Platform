import axios from "@/shared/api/axios";
import type { PageResponse } from "@/shared/types/common/pageable";
import type { UserReportCriteria, UserReportExportRequest, UserReportJob, UserReportOptions, UserReportRow, UserReportSummary } from "../types/user-report";
import type { UserReportCatalogEntry, OperationalReport, UserReportFormat } from "../types/user-report";
const base = "/users/reports";
export const userReportApi = {
  catalog: async (signal?: AbortSignal) => (await axios.get<UserReportCatalogEntry[]>(`${base}/catalog`, { signal })).data,
  operational: async (code: string, criteria: UserReportCriteria, capability: string, page: number, signal?: AbortSignal) =>
    (await axios.post<OperationalReport>(`${base}/${encodeURIComponent(code)}/preview`, { criteria, capability: capability || null }, { params: { page, size: 20 }, signal })).data,
  importRows: async (batchId: number, criteria: UserReportCriteria, page: number, signal?: AbortSignal) =>
    (await axios.post<OperationalReport>(`${base}/USER_IMPORT_OPERATIONS/${batchId}/rows`, { criteria }, { params: { page, size: 20 }, signal })).data,
  operationalDownload: async (code: string, criteria: UserReportCriteria, capability: string, format: UserReportFormat, fields: string[], signal?: AbortSignal) =>
    (await axios.post<Blob>(`${base}/${encodeURIComponent(code)}/exports/download`, { criteria, capability: capability || null, format, fields }, { responseType: "blob", signal })).data,
  options: async (signal?: AbortSignal) => (await axios.get<UserReportOptions>(`${base}/options`, signal ? { signal } : undefined)).data,
  preview: async (reportCode: string, criteria: UserReportCriteria, page: number, size = 20, signal?: AbortSignal) =>
    (await axios.post<PageResponse<UserReportRow>>(`${base}/${encodeURIComponent(reportCode)}/preview`, criteria, { params: { page, size }, ...(signal ? { signal } : {}) })).data,
  summary: async (reportCode: string, criteria: UserReportCriteria, signal?: AbortSignal) =>
    (await axios.post<UserReportSummary>(`${base}/${encodeURIComponent(reportCode)}/summary`, criteria, signal ? { signal } : undefined)).data,
  export: async (request: UserReportExportRequest, key: string, reportCode?: string) =>
    (await axios.post<UserReportJob>(reportCode ? `${base}/${encodeURIComponent(reportCode)}/exports` : `${base}/exports`, request, { headers: { "Idempotency-Key": key } })).data,
  history: async (signal?: AbortSignal) => (await axios.get<UserReportJob[]>(`${base}/exports`, signal ? { signal } : undefined)).data,
  download: async (id: number, signal?: AbortSignal) => (await axios.get<Blob>(`${base}/exports/${id}/download`, { responseType: "blob", ...(signal ? { signal } : {}) })).data,
};
