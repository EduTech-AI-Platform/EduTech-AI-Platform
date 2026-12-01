import type { ClassActivityAction } from "../types/class-activity.types";

export const CLASS_ACTIVITY_ACTION_LABELS: Record<ClassActivityAction, string> = {
  ENROLLMENT_CREATED: "Trainee enrolled",
  ENROLLMENT_UPDATED: "Enrollment updated",
  ENROLLMENT_DELETED: "Enrollment removed",
  CALENDAR_CREATED: "Calendar created",
  CALENDAR_DRAFT_SAVED: "Calendar draft saved",
  CALENDAR_VERSION_CREATED: "Calendar version created",
  CALENDAR_SYLLABUS_RELOADED: "Calendar syllabus reloaded",
  ATTENDANCE_UPDATED: "Attendance updated",
  CLASS_CREATED: "Class created",
  CLASS_UPDATED: "Class updated",
  CLASS_STATUS_CHANGED: "Class status changed",
  STAFF_ASSIGNED: "Staff assigned",
  STAFF_REMOVED: "Staff removed",
  CALENDAR_ACTIVATED: "Calendar activated",
  CLASS_MILESTONES_UPDATED: "Class milestones updated",
  CLASS_OPERATING_INFO_UPDATED: "Class operating information updated",
  ENROLLMENT_STATUS_CHANGED: "Trainee status changed",
  ENROLLMENT_TRANSFERRED: "Trainee transferred",
};

export function formatClassActivityAction(action: string | null): string {
  return action ? CLASS_ACTIVITY_ACTION_LABELS[action as ClassActivityAction] ?? action : "—";
}
