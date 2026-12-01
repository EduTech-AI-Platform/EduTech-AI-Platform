export interface ClassTopicSummaryDTO {
  classTopicId: number;
  topicId: number;
  topicCode: string;
  topicVersion: number | string;
  topicName: string;
  sequenceNo: number;
}

export interface AssessmentColumnDTO {
  topicAssessmentId: number;
  typeCode: string;
  typeName: string;
  weightPercent: number;
  quantity: number;
  orderNo: number;
}

export interface TraineeMarkRowDTO {
  enrollmentId: number;
  traineeId: number;
  fullName: string;
  personalEmail: string;
  fptAccount: string;
  status: string;
  enrollmentStatus?: string;
  editable: boolean;
  componentScores: Record<string, number | null>;
  groupAverages: Record<string, number | null>;
  totalTopicGpa: number | null;
  passed: boolean;
  finalPracticeComment?: string | null;
  isGpaFailure: boolean;
}

export interface ClassTopicMarkResponseDTO {
  classId: number;
  topicId: number;
  topicCode: string;
  topicName: string;
  passingScore: number;
  columns: AssessmentColumnDTO[];
  rows: TraineeMarkRowDTO[];
}

export interface SaveTopicMarkItem {
  enrollmentId: number;
  topicAssessmentId: number;
  slotNo: number;
  score: number | null;
}

export interface SlotScoreEntry {
  typeCode: string;
  slotIndex: number;
  score: number | null;
}

export interface UpdateComponentMarksRequestDTO {
  entries: SlotScoreEntry[];
}
