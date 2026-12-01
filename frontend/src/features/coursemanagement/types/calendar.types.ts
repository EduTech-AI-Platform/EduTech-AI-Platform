export type CalendarStatus = "DRAFT" | "ACTIVE" | "INACTIVE";
export type CalendarBlockType = "TOPIC" | "EVENT";
export type ContributionType =
  | "ADMINISTRATION"
  | "LECTURE"
  | "TEST_QUIZ"
  | "ASSIGNMENT_LAB"
  | "CLASS_MEETING"
  | "MARK";

export interface UserSummaryInfo {
  id: number;
  userCode?: string;
  email: string;
  fullName: string;
}

export interface ScheduledActivityResponse {
  id?: number;
  orderNo: number;
  name: string;
  picId?: number;
  picCode?: string;
  picName?: string;
  contributionType?: ContributionType;
  contributionTypeDisplay?: string;
  trainingFormatId?: number;
  trainingFormatName?: string;
  durationMinutes?: number;
  slotSectionId?: number;
  sectionNo?: number;
  fromTime?: string;
  toTime?: string;
  trainingRoomId?: number;
  trainingRoomCode?: string;
  trainingRoomName?: string;
  venue?: string;
  notes?: string;
  sourceTopicActivityId?: number;
}

export interface CalendarDayResponse {
  id?: number;
  dayNo: number;
  name: string;
  date?: string;
  dayOfWeek?: string;
  isOffDay?: boolean;
  isFixedDate?: boolean;
  sourceTopicSessionId?: number;
  scheduledActivities: ScheduledActivityResponse[];
}

export interface CalendarBlockResponse {
  id?: number;
  classTopicId?: number;
  blockType: CalendarBlockType;
  title: string;
  sequenceNo: number;
  slotPatternId?: number;
  slotPatternName?: string;
  slotPatternCode?: string;
  startSectionNo?: number;
  prerequisiteBlockId?: number;
  prerequisiteBlockTitle?: string;
  trainers: UserSummaryInfo[];
  mentors: UserSummaryInfo[];
  startDate?: string;
  endDate?: string;
  calendarDays: CalendarDayResponse[];
}

export interface CalendarVersionSummaryResponse {
  id: number;
  trainingClassId: number;
  classCode: string;
  className: string;
  version: string;
  calendarName: string;
  status: CalendarStatus;
  historyChange?: string;
  classStartDate?: string;
  actualLearningStartDate?: string;
  startDate?: string;
  endDate?: string;
  totalDays: number;
  activatedAt?: string;
  activatedBy?: number;
  createdAt?: string;
  updatedAt?: string;
  createdBy?: number;
  updatedBy?: number;
}

export interface CalendarDetailResponse {
  id: number;
  trainingClassId: number;
  classCode: string;
  className: string;
  version: string;
  calendarName: string;
  status: CalendarStatus;
  historyChange?: string;
  classStartDate?: string;
  actualLearningStartDate?: string;
  startDate?: string;
  endDate?: string;
  totalDays: number;
  baseVersionId?: number;
  activatedAt?: string;
  activatedBy?: number;
  calendarBlocks: CalendarBlockResponse[];
}

export interface CalendarOverviewItemResponse {
  blockId: number;
  title: string;
  blockType: CalendarBlockType;
  sequenceNo: number;
  startDate?: string;
  endDate?: string;
  durationDays: number;
  trainerNames: string[];
}

export interface CalendarOverviewChartResponse {
  versionId: number;
  calendarName: string;
  status: CalendarStatus;
  classStartDate?: string;
  actualLearningStartDate?: string;
  startDate?: string;
  endDate?: string;
  items: CalendarOverviewItemResponse[];
}

export interface ScheduledActivityUpdateRequest {
  id?: number;
  orderNo: number;
  name: string;
  picId?: number;
  contributionType?: ContributionType;
  trainingFormatId?: number;
  durationMinutes?: number;
  slotSectionId?: number;
  fromTime?: string;
  toTime?: string;
  trainingRoomId?: number;
  trainingRoomCode?: string;
  trainingRoomName?: string;
  venue?: string;
  notes?: string;
  sourceTopicActivityId?: number;
}

export interface CalendarDayUpdateRequest {
  id?: number;
  dayNo: number;
  name: string;
  date?: string;
  dayOfWeek?: string;
  isOffDay?: boolean;
  isFixedDate?: boolean;
  sourceTopicSessionId?: number;
  activities: ScheduledActivityUpdateRequest[];
}

export interface CalendarBlockUpdateRequest {
  id?: number;
  classTopicId?: number;
  blockType?: CalendarBlockType;
  title?: string;
  sequenceNo?: number;
  slotPatternId?: number;
  startSectionNo?: number;
  prerequisiteBlockId?: number;
  trainerIds?: number[];
  mentorIds?: number[];
  days: CalendarDayUpdateRequest[];
}

/** Client-side editable models used by the Adjust page (never sent as-is to the API). */
export interface EditableActivity extends ScheduledActivityUpdateRequest {
  uid: string;
}

export interface EditableDay extends Omit<CalendarDayUpdateRequest, "activities"> {
  uid: string;
  activities: EditableActivity[];
}

export interface EditableBlock extends Omit<CalendarBlockUpdateRequest, "days"> {
  uid: string;
  /** Display-only, computed by the backend recalculation. */
  startDate?: string;
  endDate?: string;
  days: EditableDay[];
}


export interface CalendarSaveDraftRequest {
  actualLearningStartDate?: string;
  blocks: CalendarBlockUpdateRequest[];
}

export interface CalendarSaveAsNewRequest {
  historyChange: string;
  actualLearningStartDate?: string;
  blocks: CalendarBlockUpdateRequest[];
}

export interface CalendarRecalculatePreviewRequest {
  actualLearningStartDate?: string;
  blocks: CalendarBlockUpdateRequest[];
}

export type CheckpointType = "STANDARD" | "INTERIM" | "FINAL";
export type MilestoneStatus = "PENDING" | "IN_PROGRESS" | "COMPLETED" | "CANCELLED";
export type MilestoneTopicFlag = "NONE" | "NEW" | "OVER_SCHEDULED";

export interface ClassMilestoneTopicResponse {
  id?: number;
  topicCode: string;
  topicName: string;
  topicVersion?: string;
  startDate?: string;
  endDate?: string;
  maxScore: number;
  passingScore: number;
  weightedNumber: number;
  flag: MilestoneTopicFlag;
  calendarBlockId?: number;
  blockType?: "TOPIC" | "EVENT";
}

export interface ClassMilestoneResponse {
  id?: number;
  milestoneKey: string;
  name: string;
  startDate: string;
  endDate: string;
  checkpointType: CheckpointType;
  salaryPaid: boolean;
  baselined: boolean;
  orderIndex: number;
  status: MilestoneStatus;
  topics: ClassMilestoneTopicResponse[];
}

export interface TraineeImpactSummaryResponse {
  totalTrainees: number;
  activeTrainees: number;
  lateJoinTrainees: number;
  deferredTrainees: number;
  droppedOutTrainees: number;
}

export interface CalendarActivationPreviewResponse {
  draftId?: number;
  versionId?: number;
  calendarName: string;
  version?: string;
  versionLock?: number;
  classStartDate?: string;
  classEndDate?: string;
  staleBase?: boolean;
  isStaleBase?: boolean;
  currentActiveVersionId?: number;
  currentActiveVersionName?: string;
  classStatus?: string;
  isClassCompleted?: boolean;
  willRevertCompletedClass?: boolean;
  milestones: ClassMilestoneResponse[];
  impactSummary?: TraineeImpactSummaryResponse;
  totalTrainees?: number;
  activeTraineesCount?: number;
  lateJoinTraineesCount?: number;
  deferredTraineesCount?: number;
  droppedTraineesCount?: number;
  warnings: string[];
}

export interface ClassMilestoneTopicRequest {
  id?: number;
  topicCode: string;
  topicName: string;
  topicVersion?: string;
  startDate?: string;
  endDate?: string;
  maxScore: number;
  passingScore: number;
  weightedNumber: number;
  flag?: MilestoneTopicFlag;
  calendarBlockId?: number;
  blockType?: "TOPIC" | "EVENT";
}

export interface ClassMilestoneRequest {
  id?: number;
  milestoneKey: string;
  name: string;
  startDate: string;
  endDate: string;
  checkpointType: CheckpointType;
  salaryPaid: boolean;
  orderIndex: number;
  topics: ClassMilestoneTopicRequest[];
}

export interface CalendarActivateRequest {
  reason?: string;
  reflectToTrainees?: boolean;
  acknowledgeStaleBase?: boolean;
  expectedVersionLock?: number;
  milestones?: ClassMilestoneRequest[];
}

