import type { BaseDTO, BaseFilter } from "@/shared/types/common/base";

export type EnrollmentStatus =
  | "ENROLLED"
  | "ACTIVE"
  | "DEFERRED"
  | "DROPPED_OUT"
  | "PASSED"
  | "FAILED"
  | "REJECTED"
  | "TRANSFERRED";

export interface EnrollmentDTO extends BaseDTO {
  id?: number;
  trainingClassId: number;
  trainingClassCode?: string;
  trainingClassName?: string;
  traineeId: number;
  traineeCode?: string;
  traineeName?: string;
  traineeEmail?: string;
  status: EnrollmentStatus;
  enrolledDate: string;
  endedDate?: string | null;
  statusReason?: string | null;
  isActive?: boolean;
  createdAt?: string;
  updatedAt?: string;
  createdBy?: number;
  updatedBy?: number;
}

export interface ClassTraineeRosterDTO {
  id: number;
  traineeId: number;
  traineeCode: string;
  fullName: string;
  fptAccount?: string | null;
  personalEmail?: string | null;
  nationalId?: string | null;
  employeeId?: string | null;
  cardId?: string | null;
  dateOfBirth?: string | null;
  gender?: "MALE" | "FEMALE" | "OTHER" | null;
  phone?: string | null;
  university?: string | null;
  universityGpa?: number | null;
  status: EnrollmentStatus;
  enrolledDate: string;
  endedDate?: string | null;
  statusReason?: string | null;
}

export interface EnrollmentFilterDTO extends Partial<BaseFilter> {
  trainingClassId?: number;
  traineeId?: number;
  status?: EnrollmentStatus;
  search?: string;
  isActive?: boolean;
}