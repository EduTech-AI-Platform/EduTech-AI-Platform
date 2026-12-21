import type { BaseDTO, BaseFilter } from "@/shared/types/common/base";

export type Gender = "MALE" | "FEMALE" | "OTHER";
export type UserStatus = "INVITED" | "ACTIVE" | "LOCKED" | "SUSPENDED" | "DEACTIVATED";
export type InvitationEmailStatus = "NOT_SENT" | "QUEUED" | "SENT" | "FAILED";
export type UserType = "STAFF" | "TRAINEE" | "INSTRUCTOR";
export type BusinessUserType = UserType;

export interface UserDTO extends BaseDTO {
  id?: number;
  status?: UserStatus;
  accountSetupCompletedAt?: string | null;
  invitationEmailStatus?: InvitationEmailStatus;
  invitationEmailAttempts?: number;
  invitationEmailLastError?: string;
  invitationEmailUpdatedAt?: string;
  failedAttempts?: number;
  lockoutUntil?: string;
  account?: string;
  userType?: UserType;
  levelIds?: number[];
  levelCodes?: string[];
  levelNames?: string[];
  email?: string;
  password?: string;
  firstName?: string;
  lastName?: string;
  phone?: string;
  nationalId?: string;
  dateOfBirth?: string;
  gender?: Gender;
  address?: string;
  avatarUrl?: string;
  /** Primary department (first of departmentIds). */
  departmentId?: number;
  /** Every department the user works in; the first one is the primary department. */
  departmentIds?: number[];
  departmentNames?: string[];
  roleIds?: number[];
  roles?: Array<{ id: number; name?: string }>;
  skillIds?: number[];
  skillNames?: string[];

  // Trainee-specific attributes
  personalEmail?: string;
  classIds?: number[];
  major?: string;
  faculty?: string;
  university?: string;
  gpa?: number;
  graduationDate?: string;
  gitlabUsername?: string;
  academicStatus?: "STUDYING" | "RESERVED" | "DROPPED_OUT" | "GRADUATED";
  enrollmentDate?: string;

  // Instructor-specific attributes
  specialization?: string;
  degree?: string;
  experienceYears?: number;
  contractType?: string;
  bio?: string;
}

export interface UserFilter extends BaseFilter {
  excludedStatus?: UserStatus;
  roleIds?: Array<string | number>;
  departmentIds?: Array<string | number>;
  levelIds?: Array<string | number>;
  skillIds?: Array<string | number>;
  account?: string;
  phone?: string;
  gender?: Gender;
  status?: UserStatus;
  accountSetupCompletedAt?: string | null;
}
