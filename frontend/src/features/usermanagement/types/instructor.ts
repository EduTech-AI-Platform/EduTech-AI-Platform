import type { BaseDTO, BaseFilter } from "@/shared/types/common/base";
import type { Gender, InvitationEmailStatus, UserStatus } from "./user";

export interface InstructorDTO extends BaseDTO {
  userId?: string | number;
  account?: string;
  specialization?: string;
  degree?: string;
  experienceYears?: number;
  contractType?: string;
  bio?: string;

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

export interface InstructorFilter extends BaseFilter {
  userId?: string | number;
  account?: string;
  specialization?: string;
  degree?: string;
  contractType?: string;
}
