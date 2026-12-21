import type { BaseFilter } from "@/shared/types/common/base";

export type ClassStatus = "DRAFT" | "ONGOING" | "COMPLETED" | "CANCELLED";

export interface TrainingClassSummaryDTO {
  id: number;
  code: string;
  name: string;
  status: ClassStatus;

  programId: number;
  programCode: string;
  programName: string;
  programVersion: string;

  academyBrandId: number;
  academyBrandCode: string;
  academyBrandName: string;

  traineeTypeId: number;
  traineeTypeCode: string;
  traineeTypeName: string;

  deliveryTypeId?: number | null;
  deliveryTypeCode?: string | null;
  deliveryTypeName?: string | null;
  skillId?: number | null;
  skillCode?: string | null;
  skillName?: string | null;

  plannedTraineeCount?: number | null;
  actualTraineeCount?: number;
  classAdmins?: string[];
  masterTrainers?: string[];
  plannedRevenue?: number | string | null;
  globalSe?: boolean | null;
  jobRecommendation?: boolean | null;
  salaryPaid?: boolean | null;
  keyProgram?: string | null;
  scope?: string | null;
  subjectType?: string | null;

  expectedStartDate: string;
  expectedEndDate: string;
  actualStartDate?: string | null;
  actualEndDate?: string | null;

  isActive: boolean;
  updatedAt?: string | null;
  updatedBy?: number | null;
}

export interface ClassStaffDTO {
  id: number;
  trainingClassId: number;
  userId: number;
  userCode?: string | null;
  userEmail?: string | null;
  userFullName?: string | null;
  roleId: number;
  roleCode?: string | null;
  roleName?: string | null;
}

export interface ClassStaffRequestDTO {
  userId: number;
  roleId: number;
}

export interface TrainingClassDetailDTO extends TrainingClassSummaryDTO {
  departmentId?: number | null;
  departmentCode?: string | null;
  departmentName?: string | null;
  location?: string | null;
  trainingFormatId?: number | null;
  trainingFormatCode?: string | null;
  trainingFormatName?: string | null;
  earlyGraduatedDate?: string | null;
  note?: string | null;
  createdAt?: string | null;
  createdBy?: number | null;
  classStaffs?: ClassStaffDTO[];
  myClassRoles?: string[];
}

// PUT preserves omitted fields. Changing program regenerates class topics; status uses its own endpoint.
export interface TrainingClassUpdateDTO {
  location?: string;
  programId?: number;
  code?: string;
  name?: string;
  academyBrandId?: number;
  traineeTypeId?: number;
  departmentId?: number | null;
  trainingFormatId?: number;
  deliveryTypeId?: number;
  skillId?: number;
  plannedTraineeCount?: number;
  plannedRevenue?: number | string;
  globalSe?: boolean;
  jobRecommendation?: boolean;
  salaryPaid?: boolean;
  keyProgram?: string;
  scope?: string;
  subjectType?: string;
  expectedStartDate?: string;
  expectedEndDate?: string;
  actualStartDate?: string;
  actualEndDate?: string;
  earlyGraduatedDate?: string;
  note?: string;
  isActive?: boolean;
}

export interface TrainingClassFilterDTO extends Partial<BaseFilter> {
  code?: string;
  programId?: number;
  academyBrandId?: number;
  status?: ClassStatus;
}

export interface TrainingClassCreateDTO extends TrainingClassUpdateDTO {
  code: string;
  name: string;
  programId: number;
  academyBrandId: number;
  traineeTypeId: number;
  expectedStartDate: string;
  expectedEndDate: string;
  isActive: boolean;
}
