import dayjs from "dayjs";
import type { ManagedClassStatus, TeachingClass } from "@/features/usermanagement/types/managed-trainee";

export type ClassStatusFilter = ManagedClassStatus | "ALL";

export const ALL_CLASS_STATUSES: ManagedClassStatus[] = ["DRAFT", "ONGOING", "COMPLETED", "CANCELLED"];

export const toClassStatuses = (filter: ClassStatusFilter): ManagedClassStatus[] =>
  filter === "ALL" ? ALL_CLASS_STATUSES : [filter];

export const CLASS_STATUS_DISPLAY: Record<ManagedClassStatus, { label: string; className: string }> = {
  DRAFT: { label: "Draft", className: "border-slate-300 bg-slate-50 text-slate-700" },
  ONGOING: { label: "Ongoing", className: "border-emerald-300 bg-emerald-50 text-emerald-700" },
  COMPLETED: { label: "Completed", className: "border-sky-300 bg-sky-50 text-sky-700" },
  CANCELLED: { label: "Cancelled", className: "border-rose-300 bg-rose-50 text-rose-700" },
};

const STAFF_ROLE_LABELS: Record<string, string> = {
  TRAINER: "Trainer",
  MASTER_TRAINER: "Master Trainer",
};

export const formatStaffRoles = (roles: string[] = []) =>
  roles.map((role) => STAFF_ROLE_LABELS[role] ?? role).join(", ");

const formatDate = (value?: string | null) => (value ? dayjs(value).format("DD/MM/YYYY") : "—");

/** Prefer actual dates, fall back to the planned ones. */
export const formatClassPeriod = (item: TeachingClass) =>
  `${formatDate(item.actualStartDate ?? item.expectedStartDate)} → ${formatDate(
    item.actualEndDate ?? item.expectedEndDate,
  )}`;
