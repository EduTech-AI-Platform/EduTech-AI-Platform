import type { BaseDTO, BaseFilter } from "@/shared/types/common/base";
import type { Gender, InvitationEmailStatus, UserStatus } from "./user";

export interface InstructorDTO extends BaseDTO {
  userId?: number;
  instructorCode?: string;
  specialization?: string;
  degree?: string;
  experienceYears?: number;
  contractType?: string;
  bio?: string;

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

export interface InstructorFilter extends BaseFilter {
  userId?: number;
  instructorCode?: string;
  specialization?: string;
  degree?: string;
  contractType?: string;
}
