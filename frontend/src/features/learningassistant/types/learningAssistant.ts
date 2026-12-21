export type GapSeverity = "HIGH" | "MEDIUM" | "OK";
export type CourseLevel = "BEGINNER" | "INTERMEDIATE" | "ADVANCED";
export type GapTrend = "IMPROVED" | "DECLINED" | "STABLE" | "NEW";

export interface SkillGapItem {
  skillId: number;
  skillName: string;
  categoryName?: string | null;
  scorePercent: number;
  weightedScorePercent: number;
  severity: GapSeverity;
  recommendedLevel: CourseLevel;
  trend: GapTrend;
  previousScorePercent?: number | null;
  questionCount: number;
  correctCount: number;
}

export interface UnmappedSignal {
  sourceSystem: "ASSESSMENT_TAG";
  rawLabel: string;
  questionCount: number;
  queuedMappingId?: string | null;
}

export interface SkillGapReportPayload {
  mode: "EXAM_ATTEMPT" | "OVERALL_PROFILE";
  primaryAttemptId?: string | null;
  sourceAttemptIds: string[];
  thresholds: {
    highBelowPercent: number;
    mediumBelowPercent: number;
  };
  gaps: SkillGapItem[];
  unmappedSignals: UnmappedSignal[];
  summary?: string | null;
}

export interface WorkerEnvelope<TPayload> {
  envelopeId: string;
  schema: string;
  schemaVersion: number;
  artifactId?: string | null;
  runId: string;
  correlationId: string;
  causationId?: string | null;
  producer: string;
  subjectUserId: number;
  triggerType: "EVENT" | "CHAT" | "ON_DEMAND" | "REPLAY";
  idempotencyKey: string;
  producedAt: string;
  payload: TPayload;
}

export type SkillGapReportEnvelope = WorkerEnvelope<SkillGapReportPayload>;

export interface MatchedGapRef {
  skillId: number;
  skillName: string;
  severity: "HIGH" | "MEDIUM" | "SELF_REPORTED";
}

export interface CourseRecommendationItem {
  priorityRank: number;
  courseId: number;
  title: string;
  level: CourseLevel;
  category: string;
  price: number;
  isFree?: boolean;
  enrollmentStatus: "NOT_ENROLLED" | "IN_PROGRESS";
  actionLabel?: "CONTINUE_LEARNING" | "START_LEARNING" | "VIEW_COURSE";
  matchedGaps: MatchedGapRef[];
  matchScore?: number;
  reasonCodes: string[];
  explanation?: string | null;
}

export interface CourseRecommendationPayload {
  basedOnReportArtifactId: string | null;
  recommendations: CourseRecommendationItem[];
  uncoveredGaps: MatchedGapRef[];
  excludedCompletedCourseIds: number[];
}

export type CourseRecommendationEnvelope = WorkerEnvelope<CourseRecommendationPayload>;

export interface DiagnosticSessionPayload {
  assessmentId: string;
  attemptId?: string | null;
  purpose: "DIAGNOSTIC";
  questionType: "QUIZ";
  requestedSkills: Array<{
    rawInput: string;
    canonicalSkillId?: number | null;
    canonicalSkillName?: string | null;
  }>;
  totalQuestions: number;
  bankQuestionCount: number;
  aiGeneratedQuestionCount: number;
  estimatedMinutes?: number | null;
  launchPath: string;
  chatSessionId?: string | null;
}

export interface ChatQuickAction {
  type: "CONFIRM_DIAGNOSTIC_TEST" | "DIRECT_COURSE_ADVICE" | "ANALYZE_MY_SKILLS";
  label: string;
  skills?: Array<{
    rawInput?: string;
    canonicalSkillId?: number | null;
    canonicalSkillName?: string | null;
  }>;
  questionCount?: number;
}

export interface ChatMessageMetadata {
  cardType?: string;
  quickActions?: ChatQuickAction[];
  diagnostic?: DiagnosticSessionPayload;
  recommendation?: CourseRecommendationPayload;
  skillGapReport?: SkillGapReportEnvelope;
  courseRecommendation?: CourseRecommendationEnvelope;
}

export interface ChatSessionSummary {
  id: string;
  title: string;
  createdAt: string;
  updatedAt: string;
}

export interface ChatMessageDto {
  id: string;
  role: "USER" | "ASSISTANT" | "SYSTEM";
  content: string;
  metadata: ChatMessageMetadata | null;
  createdAt: string;
}

export interface ChatSessionDetail {
  session: ChatSessionSummary;
  messages: ChatMessageDto[];
}

export interface SendMessageResponse {
  userMessage: ChatMessageDto;
  assistantMessage: ChatMessageDto;
}

export interface LatestInsightsResponse {
  skillGapReport: SkillGapReportEnvelope | null;
  courseRecommendation: CourseRecommendationEnvelope | null;
}

export interface AttemptInsightsResponse {
  attemptId: string;
  skillGapReport: SkillGapReportEnvelope | null;
  courseRecommendation: CourseRecommendationEnvelope | null;
}

export interface SkillMappingDto {
  id: string;
  sourceSystem: "ASSESSMENT_TAG" | "COURSE_SKILL" | "USER_ALIAS" | string;
  rawLabel: string;
  normalizedLabel: string;
  canonicalSkillId: number | null;
  canonicalSkillName: string | null;
  status: "PENDING" | "APPROVED" | "REJECTED";
  matchMethod: string | null;
  suggestedSkillId: number | null;
  confidence: number | null;
  rationale: string | null;
  occurrenceCount: number;
  reviewedBy: number | null;
  reviewedAt: string | null;
}
