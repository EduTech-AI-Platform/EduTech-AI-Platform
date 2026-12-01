import type { BaseDTO, BaseFilter } from "@/shared/types/common/base";
import type { Gender, InvitationEmailStatus, UserStatus } from "./user";

export type AcademicStatus = "STUDYING" | "RESERVED" | "DROPPED_OUT" | "GRADUATED";

export interface TraineeDTO extends BaseDTO {
  userId?: number;
  traineeCode?: string;
  account?: string;
  personalEmail?: string;
  nationalId?: string;
  employeeId?: string;
  currentClass?: string;
  major?: string;
  faculty?: string;
  university?: string;
  gpa?: number;
  graduationDate?: string;
  language?: string;
  cardId?: string;
  gitlabUsername?: string;
  note?: string;
  academicStatus?: AcademicStatus;
  enrollmentDate?: string;

  email?: string;
  firstName?: string;
  lastName?: string;
  userCode?: string;
  phone?: string;
  dateOfBirth?: string;
  gender?: Gender;
  address?: string;
  status?: UserStatus;
  invitationEmailStatus?: InvitationEmailStatus;
  departmentIds?: number[];
  departmentNames?: string[];
  roleIds?: number[];
  skillIds?: number[];
  skillNames?: string[];
  userType?: string;
}

export interface TraineeFilter extends BaseFilter {
  userId?: number;
  traineeCode?: string;
  currentClass?: string;
  major?: string;
  academicStatus?: AcademicStatus;
  university?: string;
}
