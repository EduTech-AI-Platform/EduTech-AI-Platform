export interface AssessmentDashboard {
  generatedAt: string;
  trendYear: number;
  catalog: { status: string; count: number }[];
  openLinks: number;
  inProgressAttempts: number;
  submittedAttempts: number;
  monthlyActivity: { month: number; started: number; submitted: number }[];
  upcomingSessions: { assessmentId: string; groupId: string; title: string; groupName: string; startsAt: string }[];
  recentSubmissions: { assessmentId: string; groupId: string; attemptId: string; title: string; candidateName: string; attemptNumber: number; submittedAt: string }[];
  scores: {
    released: number; averageScore: number | null; passed: number; failed: number;
    passRate: number | null; thresholdNotConfigured: number;
    pendingGrading: number; pendingRelease: number; unavailable: number;
  };
}

export interface AssessmentDashboardFilters {
  departmentId?: number;
  type?: string;
  trendYear?: number;
}
