import type { BaseDTO, BaseFilter } from "@/shared/types/common/base";

export type AcademicStatus =
  | "STUDYING"
  | "RESERVED"
  | "DROPPED_OUT"
  | "GRADUATED";

export interface TraineeProfile extends BaseDTO {
  id: number;
  userId?: number;
  traineeCode: string;
  fullName: string;
  firstName?: string;
  lastName?: string;
  email: string;
  personalEmail?: string;
  phone?: string;
  academicStatus: AcademicStatus | string;

  // Personal Info (S036)
  fptAccount?: string;
  nationalId?: string;
  cardId?: string;
  dateOfBirth?: string;
  gender?: "MALE" | "FEMALE" | "OTHER" | string;
  address?: string;
  gitlabUsername?: string;

  // Academic / Education (S036)
  university?: string;
  faculty?: string;
  major?: string;
  universityGpa?: number;
  graduationYear?: number;
  foreignLanguage?: string;

  // Entry Info (S037)
  toeicScore?: number;
  englishCommunicationSkill?: string;
  technicalSkill?: string;
  interviewResult?: string;
  interviewRank?: string;

  // Audit
  createdAt?: string;
  updatedAt?: string;
  createdBy?: number;
  updatedBy?: number;
}

export interface TraineeSaveRequest {
  id?: number;
  traineeCode?: string;
  fullName?: string;
  firstName?: string;
  lastName?: string;
  email?: string;
  personalEmail?: string;
  phone?: string;
  academicStatus?: AcademicStatus | string;

  // Personal Info
  fptAccount?: string;
  nationalId?: string;
  cardId?: string;
  dateOfBirth?: string;
  gender?: string;
  address?: string;
  gitlabUsername?: string;

  // Academic / Education
  university?: string;
  faculty?: string;
  major?: string;
  universityGpa?: number;
  graduationYear?: number;
  foreignLanguage?: string;

  // Entry Info (S037)
  toeicScore?: number;
  englishCommunicationSkill?: string;
  technicalSkill?: string;
  interviewResult?: string;
  interviewRank?: string;
}

export interface TrainingHistoryItem {
  id?: number;
  enrollmentId?: number;
  trainingClassId: number;
  trainingClassCode: string;
  trainingClassName: string;
  status: string;
  enrolledDate: string;
  endedDate?: string;
  statusReason?: string;
  note?: string;
}

export interface TraineeFilterDTO extends Partial<BaseFilter> {
  search?: string;
  academicStatus?: string;
  university?: string;
  page?: number;
  size?: number;
  sort?: string;
}
