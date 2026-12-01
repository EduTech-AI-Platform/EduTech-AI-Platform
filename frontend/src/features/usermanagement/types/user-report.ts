import type { UserStatus } from "./user";
export interface UserReportCriteria {
  departmentId?: number;
  includeDescendants: boolean;
  roleId?: number;
  status?: UserStatus;
  setupCompleted?: boolean;
  createdFrom?: string;
  createdTo?: string;
  search?: string;
}
export type UserReportKind = "DETAIL" | "STATUS" | "DEPARTMENT";
export const EMPTY_REPORT_FILTERS: UserReportCriteria = { includeDescendants: true };
export interface UserReportRow {
  id: number; userCode?: string; firstName?: string; lastName?: string; email: string; status: string;
  departments: string[]; roles: string[]; createdAt: string; accountSetupCompletedAt?: string;
}
export interface UserReportSummary {
  totalUsers: number; generatedAt: string;
  statuses: UserReportGroup[]; departments: UserReportGroup[];
}
export interface UserReportGroup { key: string; label: string; count: number }
export interface UserReportOptions { departments: { id: number; label: string }[]; roles: { id: number; label: string }[] }
export interface UserReportJob {
  id: number; kind: UserReportKind; criteria: UserReportCriteria;
  state: "QUEUED" | "PROCESSING" | "READY" | "FAILED" | "EXPIRED";
  createdAt: string; generatedAt?: string; expiresAt?: string; rowCount: number; error?: string;
}
