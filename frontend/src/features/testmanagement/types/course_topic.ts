export interface CourseTopic {
  id: number;
  code: string;
  name: string;
  version: string;
  status: "DRAFT" | "ACTIVE" | "INACTIVE";
  isActive: boolean;
}

export interface CourseTopicPage {
  content: CourseTopic[];
  number: number;
  totalPages: number;
}

export interface CourseTopicAssessment {
  id: number;
  topicId: number;
  assessmentTypeId: number;
  assessmentTypeCode: string;
  assessmentTypeName: string;
  isActive: boolean;
  orderNo: number;
}

/** null means independent; an object means the author is choosing a Course link. */
export interface AssessmentCourseTopicSelection {
  topicId: number | null;
  courseAssessmentTypeId: number | null;
}
