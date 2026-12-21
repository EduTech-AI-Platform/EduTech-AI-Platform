export type ProgramStatus = "DRAFT" | "ACTIVE" | "INACTIVE";

export interface TrainingProgramTopicDTO {
  id?: number;
  displayOrder: number;
  topicId: number;
  topicCode: string;
  topicVersion: string;
  topicName: string;
  totalSessions: number;
  totalDurationMinutes: number;
}

export interface TrainingProgramSummaryDTO {
  id: number;
  code: string;
  version: string;
  name: string;

  technicalGroupId: number;
  technicalGroupCode?: string;
  technicalGroupName?: string;

  academyBrandId?: number | null;
  academyBrandCode?: string;
  academyBrandName?: string;

  status: ProgramStatus;
  totalTopics: number;

  isActive?: boolean;
  updatedAt?: string;
  updatedBy?: number | string;
}

export interface TrainingProgramDetailDTO extends TrainingProgramSummaryDTO {
  sourceProgramId?: number | null;
  sourceProgramCode?: string;
  sourceProgramVersion?: string;

  contentLink?: string;
  description?: string;

  programTopics: TrainingProgramTopicDTO[];

  totalTopics: number;
  totalSessions: number;
  totalDurationMinutes: number;

  createdAt?: string;
  createdBy?: number | string;
  rowVersion?: number;
}

export interface TrainingProgramRequestDTO {
  id?: number;
  code: string;
  version: string;
  name: string;
  technicalGroupId: number;
  academyBrandId?: number | null;
  status?: ProgramStatus;
  sourceProgramId?: number | null;
  contentLink?: string;
  description?: string;
  topicIds?: number[];
  isActive?: boolean;
  rowVersion?: number;
}

export interface TrainingProgramFilterDTO {
  search?: string;
  code?: string;
  version?: string;
  status?: ProgramStatus | "";
  technicalGroupId?: number | string;
  academyBrandId?: number | string;
  isActive?: boolean;
}
