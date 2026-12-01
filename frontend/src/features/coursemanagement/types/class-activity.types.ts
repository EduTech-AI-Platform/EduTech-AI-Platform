import type { BaseFilter } from "@/shared/types/common/base";

export interface ClassActivityDTO {
  id: number;
  trainingClassId: number;
  trainingClassCode: string;
  type: "COMMENT" | "HISTORY";
  actorId: number | null;
  actorDisplayName: string;
  avatarUrl: string | null;
  content: string;
  action: string | null;
  reason: string | null;
  createdAt: string;
  updatedAt: string | null;
}

export type ClassActivityType = "COMMENT" | "HISTORY";
export type ClassActivityAction = "CLASS_CREATED" | "CLASS_UPDATED" | "CLASS_STATUS_CHANGED" | "STAFF_ASSIGNED" | "STAFF_REMOVED"
  | "CALENDAR_ACTIVATED" | "CLASS_MILESTONES_UPDATED" | "CLASS_OPERATING_INFO_UPDATED" | "ENROLLMENT_STATUS_CHANGED" | "ENROLLMENT_TRANSFERRED"
  | "ENROLLMENT_CREATED" | "ENROLLMENT_UPDATED" | "ENROLLMENT_DELETED" | "CALENDAR_CREATED" | "CALENDAR_DRAFT_SAVED" | "CALENDAR_VERSION_CREATED" | "CALENDAR_SYLLABUS_RELOADED" | "ATTENDANCE_UPDATED";
export interface ClassActivityRequestDTO { trainingClassId?: number; content: string; }
export interface ClassActivityFilterDTO extends Partial<BaseFilter> {
  trainingClassId?: number;
  types?: ClassActivityType[];
  action?: ClassActivityAction[];
  createdAt?: { from?: string; to?: string };
  createdFrom?: string;
  createdBefore?: string;
}
