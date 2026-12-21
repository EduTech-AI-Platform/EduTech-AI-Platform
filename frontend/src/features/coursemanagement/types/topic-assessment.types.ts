export interface TopicAssessmentDTO {
  id?: number;
  topicId: number;
  topicCode?: string;
  topicVersion?: string;
  topicName?: string;
  assessmentTypeId: number;
  assessmentTypeCode?: string;
  assessmentTypeName?: string;
  quantity: number;
  weightPercent: number;
  note?: string;
  orderNo: number;
  isActive?: boolean;
}

export interface TopicAssessmentRequestDTO {
  id?: number;
  topicId: number;
  assessmentTypeId: number;
  quantity: number;
  weightPercent: number;
  note?: string;
  orderNo: number;
  isActive?: boolean;
}

export interface AssessmentTypeOption {
  id: number;
  code: string;
  name: string;
  displayOrder?: number;
}
