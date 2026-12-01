import type { UserDTO, UserType } from "./user";
import type { AcademicStatus } from "./trainee";

export interface UserSessionDTO {
  id: number;
  createdAt: string;
  expiryDate: string;
  isCurrent: boolean;
  deviceInfo?: string;
  ipAddress?: string;
}

export interface UserProfileDTO extends UserDTO {
  userType?: UserType;
  departmentName?: string;
  skills?: string[];
  revokeOtherSessions?: boolean;

  // Trainee fields (inherited dynamically when user is a Trainee)
  traineeCode?: string;
  currentClass?: string;
  major?: string;
  gpa?: number;
  academicStatus?: AcademicStatus;
  university?: string;
  enrollmentDate?: string;

  // Instructor fields (inherited dynamically when user is an Instructor)
  instructorCode?: string;
  specialization?: string;
  degree?: string;
  experienceYears?: number;
  contractType?: string;
  bio?: string;
}

export interface TraineeProfileDTO extends UserProfileDTO {
  userType: "TRAINEE";
}

export interface InstructorProfileDTO extends UserProfileDTO {
  userType: "INSTRUCTOR";
}

export interface StaffProfileDTO extends UserProfileDTO {
  userType: "STAFF";
}
