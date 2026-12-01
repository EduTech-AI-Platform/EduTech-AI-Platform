export interface CourseDashboardFilterParams {
  brandId?: number | null;
  technicalGroupId?: number | null;
  classId?: number | null;
  year?: number | null;
}

export interface NameCountResponse {
  name: string;
  count: number;
  percentage?: number;
}

export interface MonthlyClassTrendResponse {
  month: number;
  monthName: string;
  expectedCount: number;
  actualCount: number;
}

export interface TimeAllocationShareResponse {
  deliveryTypeName: string;
  totalMinutes: number;
  percentage: number;
}

export interface TechGroupTopicStatusResponse {
  techGroupName: string;
  activeCount: number;
  draftCount: number;
  totalCount: number;
}

export interface AssessmentWeightStatResponse {
  assessmentTypeName: string;
  avgQuantity: number;
  avgWeightPercent: number;
  count: number;
}

export interface ClassCapacityCompareResponse {
  classId: number;
  classCode: string;
  className: string;
  plannedCount: number;
  actualCount: number;
  fillRate: number;
}

export interface UpcomingClassResponse {
  id: number;
  code: string;
  name: string;
  status: string;
  expectedStartDate: string;
  brandName?: string;
  technicalGroupName?: string;
  plannedTraineeCount?: number;
  enrolledCount?: number;
}

export interface AtRiskClassResponse {
  id: number;
  code: string;
  name: string;
  riskType: string;
  riskReason: string;
  attendanceRate: number;
  dropoutRate: number;
}

export interface PendingTopicResponse {
  id: number;
  code: string;
  version: string;
  name: string;
  technicalGroupName?: string;
  createdAt: string;
  daysInDraft: number;
}

export interface CourseDashboardSummaryResponse {
  totalClasses?: number;
  ongoingClasses?: number;
  activeClasses?: number;
  draftClasses?: number;
  completedClasses?: number;
  totalTrainees?: number;
  activeTrainees?: number;
  graduationRate?: number;
  attendanceRate?: number;
  totalTopics?: number;
  activeTopics?: number;
  draftTopics?: number;
  totalPrograms?: number;
  enrollmentCapacityRate?: number;
  avgCapacityFillRate?: number;
}

export interface ClassAnalyticsResponse {
  classesByStatus?: NameCountResponse[];
  statusDistribution?: NameCountResponse[];
  classesByTechGroup?: NameCountResponse[];
  byTechnicalGroup?: NameCountResponse[];
  classesByBrand?: NameCountResponse[];
  byBrand?: NameCountResponse[];
  classesByFormat?: NameCountResponse[];
  byFormat?: NameCountResponse[];
  monthlyTrends: MonthlyClassTrendResponse[];
}

export interface CurriculumAnalyticsResponse {
  timeAllocations?: TimeAllocationShareResponse[];
  timeAllocationShare?: TimeAllocationShareResponse[];
  topicStatusByTechGroup: TechGroupTopicStatusResponse[];
  assessmentAverages?: AssessmentWeightStatResponse[];
  assessmentWeightStats?: AssessmentWeightStatResponse[];
  averageSessionsPerTopic?: number;
  averageChaptersPerTopic?: number;
}

export interface TraineeAnalyticsResponse {
  outcomeBreakdown?: NameCountResponse[];
  outcomeDistribution?: NameCountResponse[];
  attendanceBreakdown: NameCountResponse[];
  capacityComparisons?: ClassCapacityCompareResponse[];
  capacityComparison?: ClassCapacityCompareResponse[];
  totalEnrollments?: number;
  passedCount?: number;
  failedCount?: number;
  dropoutCount?: number;
}

export interface AlertsAndUpcomingResponse {
  upcomingClasses: UpcomingClassResponse[];
  atRiskClasses: AtRiskClassResponse[];
  pendingTopics: PendingTopicResponse[];
}
