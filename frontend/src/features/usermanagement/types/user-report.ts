import type { ReportFormat, ReportGroup } from "@/shared/components/report";
import type { UserStatus, UserType } from "./user";
export interface UserReportCriteria {
  departmentId?: number;
  includeDescendants: boolean;
  roleId?: number;
  status?: UserStatus;
  userType?: UserType;
  setupCompleted?: boolean;
  setupWaitingOverDays?: 7 | 30;
  loginActivityFilter?: "NO_SUCCESS" | "OVER_30" | "OVER_60" | "OVER_90";
  createdFrom?: string;
  createdTo?: string;
  search?: string;
}
export type UserReportKind = "DETAIL" | "STATUS" | "DEPARTMENT";
export type UserReportFormat = ReportFormat;
export interface UserReportExportRequest {
  criteria: UserReportCriteria;
  kind: UserReportKind;
  format: UserReportFormat;
  excludeFields?: string[];
}
export const USER_REPORT_COLUMNS = [
  { key: "account", label: "Account" },
  { key: "firstName", label: "First name" },
  { key: "lastName", label: "Last name" },
  { key: "email", label: "Email" },
  { key: "userType", label: "User type" },
  { key: "status", label: "Status" },
  { key: "departments", label: "Departments" },
  { key: "roles", label: "Roles" },
  { key: "createdAt", label: "Created at" },
  { key: "accountSetupCompletedAt", label: "Account setup completed at" },
] as const;
export type UserReportColumnKey = (typeof USER_REPORT_COLUMNS)[number]["key"];
export const EMPTY_REPORT_FILTERS: UserReportCriteria = { includeDescendants: true };
export interface UserReportRow {
  id: number; account?: string; firstName?: string; lastName?: string; email: string; userType?: UserType; status: string;
  departments: string[]; roles: string[]; createdAt: string; accountSetupCompletedAt?: string;
}
export interface UserReportSummary {
  totalUsers: number; generatedAt: string;
  statuses: UserReportGroup[]; departments: UserReportGroup[];
  userTypes?: UserReportGroup[];
  onboarding?: { completed: number; pending: number; unknown: number; completionRate: number | null };
  waitingBuckets?: UserReportGroup[];
  cohorts?: UserReportGroup[];
}
export interface UserReportCatalogEntry { code: string; title: string; ready: boolean; requiredPermissions: string[]; exportPermissions: string[]; description?: string; grain?: string; coverage?: string; filters?: string[] }
export interface OperationalReport { reportCode: string; content: Record<string, unknown>[]; totalElements: number; totalUsers: number | null; fields: string[]; generatedAt: string; warnings: string[]; dailyActivity?: { activityDate: string; successfulLogins: number; failedLogins: number }[] }
export type UserReportGroup = ReportGroup;
export interface UserReportOptions { departments: { id: number; label: string }[]; roles: { id: number; label: string }[] }
export interface UserReportJob {
  id: number; kind: UserReportKind; criteria: UserReportCriteria;
  format?: UserReportFormat; includeFields?: string[]; excludeFields?: string[];
  state: "QUEUED" | "PROCESSING" | "READY" | "FAILED" | "EXPIRED";
  createdAt: string; generatedAt?: string; expiresAt?: string; rowCount: number; error?: string;
}
