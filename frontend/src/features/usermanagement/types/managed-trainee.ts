/**
 * "Which trainees does an instructor manage" — mirrors backend
 * usermanagement/managedtrainee DTOs. Class / enrollment statuses are declared here on purpose
 * so usermanagement does not depend on the coursemanagement feature.
 */

export type ManagedClassStatus = "DRAFT" | "ONGOING" | "COMPLETED" | "CANCELLED";

export type ManagedEnrollmentStatus =
  | "ENROLLED"
  | "ACTIVE"
  | "DEFERRED"
  | "DROPPED_OUT"
  | "PASSED"
  | "FAILED"
  | "REJECTED"
  | "TRANSFERRED";

export interface TeachingClass {
  classId: number;
  code: string;
  name: string;
  status: ManagedClassStatus;
  /** Staff role codes the instructor holds in the class, e.g. ["MASTER_TRAINER", "TRAINER"]. */
  myRoles: string[];
  expectedStartDate?: string | null;
  expectedEndDate?: string | null;
  actualStartDate?: string | null;
  actualEndDate?: string | null;
  /** ACTIVE + ENROLLED trainees. */
  traineeCount: number;
}

export interface ManagedTrainee {
  enrollmentId: number;
  traineeId: number;
  traineeCode?: string | null;
  fullName?: string | null;
  email?: string | null;
  fptAccount?: string | null;
  enrollmentStatus: ManagedEnrollmentStatus;
  enrolledDate?: string | null;
}

export interface InstructorOption {
  userId: number;
  userCode?: string | null;
  fullName?: string | null;
  email?: string | null;
  userType?: string | null;
  teachingClassCount: number;
}

export interface ManagedTraineeQuery {
  page?: number;
  size?: number;
  sort?: string | string[];
  search?: string;
  enrollmentStatuses?: ManagedEnrollmentStatus[];
}

export const MANAGED_CLASS_STATUS_OPTIONS: { label: string; value: ManagedClassStatus }[] = [
  { label: "Ongoing", value: "ONGOING" },
  { label: "Draft", value: "DRAFT" },
  { label: "Completed", value: "COMPLETED" },
  { label: "Cancelled", value: "CANCELLED" },
];

export const MANAGED_ENROLLMENT_STATUS_OPTIONS: { label: string; value: ManagedEnrollmentStatus }[] = [
  { label: "Active", value: "ACTIVE" },
  { label: "Enrolled", value: "ENROLLED" },
  { label: "Deferred", value: "DEFERRED" },
  { label: "Dropped Out", value: "DROPPED_OUT" },
  { label: "Passed", value: "PASSED" },
  { label: "Failed", value: "FAILED" },
  { label: "Rejected", value: "REJECTED" },
  { label: "Transferred", value: "TRANSFERRED" },
];

/** Backend default when no enrollment status filter is sent. */
export const DEFAULT_MANAGED_ENROLLMENT_STATUSES: ManagedEnrollmentStatus[] = ["ACTIVE", "ENROLLED"];

export const MANAGED_TRAINEE_PERMISSIONS = {
  self: "MY_TRAINEE_READ",
  admin: "INSTRUCTOR_TRAINEE_READ",
} as const;
