export type TopicStatus = "DRAFT" | "ACTIVE" | "INACTIVE";

export interface TopicSummaryDTO {
  id: number;
  code: string;
  version: string;
  name: string;
  technicalGroupId: number;
  technicalGroupCode?: string;
  technicalGroupName?: string;
  status: TopicStatus;
  passingScore?: number;
  isActive?: boolean;
  updatedAt?: string;
  updatedBy?: number | string;
  createdAt?: string;
  createdBy?: number | string;
}

export interface TopicDetailDTO extends TopicSummaryDTO {
  sourceTopicId?: number;
  sourceTopicCode?: string;
  sourceTopicVersion?: string;

  // Content Description (Syllabus)
  trainingAudience?: string;
  courseObjectives?: string;
  topicOutline?: string;
  textbook?: string;
  referenceMaterials?: string;
  technicalRequirements?: string;

  // Pass Criteria & Retake
  passCriteriaNote?: string;
  maxRetakeCount?: number;
  retakeScoreCap?: number;

  // Principles
  traineePrinciples?: string;
  trainerPrinciples?: string;
  trainingPrinciples?: string;
  markingPrinciples?: string;
  waiverCriteria?: string;
  otherPrinciples?: string;
}

export interface TopicRequestDTO {
  id?: number;
  code: string;
  version: string;
  name: string;
  technicalGroupId: number;
  status?: TopicStatus;
  sourceTopicId?: number | null;
  passingScore?: number;
  passCriteriaNote?: string;
  maxRetakeCount?: number;
  retakeScoreCap?: number;
  trainingAudience?: string;
  courseObjectives?: string;
  topicOutline?: string;
  textbook?: string;
  referenceMaterials?: string;
  technicalRequirements?: string;
  traineePrinciples?: string;
  trainerPrinciples?: string;
  trainingPrinciples?: string;
  markingPrinciples?: string;
  waiverCriteria?: string;
  otherPrinciples?: string;
  isActive?: boolean;
}

export interface TopicFilterDTO {
  search?: string;
  code?: string;
  version?: string;
  status?: TopicStatus | "";
  technicalGroupId?: number | string;
  isActive?: boolean;
}

export interface TopicImportResponseDTO {
  topicId: number;
  code: string;
  name: string;
  version: string;
  status: TopicStatus;
  chapterCount: number;
  sessionCount: number;
  activityCount: number;
  assessmentCount: number;
  warnings?: string[];
}
