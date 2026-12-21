import type { BaseDTO, BaseFilter } from "@/shared/types/common/base";
import type { Gender, InvitationEmailStatus, UserStatus } from "./user";

export type AcademicStatus = "STUDYING" | "RESERVED" | "DROPPED_OUT" | "GRADUATED";

export interface TraineeDTO extends BaseDTO {
  userId?: string | number;
  account?: string;
  personalEmail?: string;
  nationalId?: string;
  classIds?: number[];
  major?: string;
  faculty?: string;
  university?: string;
  gpa?: number;
  graduationDate?: string;
  gitlabUsername?: string;
  academicStatus?: AcademicStatus;
  enrollmentDate?: string;

  email?: string;
  firstName?: string;
  lastName?: string;
  phone?: string;
  dateOfBirth?: string;
  gender?: Gender;
  address?: string;
  status?: UserStatus;
  invitationEmailStatus?: InvitationEmailStatus;
  departmentIds?: Array<string | number>;
  departmentNames?: string[];
  roleIds?: Array<string | number>;
  skillIds?: Array<string | number>;
  skillNames?: string[];
  userType?: string;
}

export interface TraineeFilter extends BaseFilter {
  userId?: string | number;
  account?: string;
  major?: string;
  academicStatus?: AcademicStatus;
  university?: string;
}
