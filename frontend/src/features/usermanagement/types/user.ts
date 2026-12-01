import type { BaseDTO, BaseFilter } from "@/shared/types/common/base";

export type Gender = "MALE" | "FEMALE" | "OTHER";
export type UserStatus = "INVITED" | "ACTIVE" | "LOCKED" | "SUSPENDED" | "DEACTIVATED";
export type InvitationEmailStatus = "NOT_SENT" | "QUEUED" | "SENT" | "FAILED";
export type UserType = "STAFF" | "TRAINEE" | "INSTRUCTOR";
export type BusinessUserType = UserType;

export interface UserDTO extends BaseDTO {
  status?: UserStatus;
  accountSetupCompletedAt?: string | null;
  invitationEmailStatus?: InvitationEmailStatus;
  invitationEmailAttempts?: number;
  invitationEmailLastError?: string;
  invitationEmailUpdatedAt?: string;
  failedAttempts?: number;
  lockoutUntil?: string;
  userCode?: string;
  userType?: UserType;
  userTypes?: UserType[];
  levelId?: number;
  levelCode?: string;
  levelName?: string;
  email?: string;
  password?: string;
  firstName?: string;
  lastName?: string;
  phone?: string;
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
  roleIds?: number[];
  departmentIds?: number[];
  skillIds?: number[];
  userCode?: string;
  phone?: string;
  gender?: Gender;
  status?: UserStatus;
  accountSetupCompletedAt?: string | null;
}
