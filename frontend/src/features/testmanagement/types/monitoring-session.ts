import type { AnomalyType, ViolationLevel } from "@/features/testmanagement/types/monitoring_config";
import type { FaceFocusAnomalyType } from "@/features/testmanagement/types/monitoring_config";

export type AnomalyReviewStatus = "PENDING_REVIEW" | "IN_REVIEW" | "REVIEWED";
export type AnomalyReviewResult = "SUBSTANTIATED" | "UNSUBSTANTIATED";

export type MonitoringSessionStatus = "ACTIVE" | "PAUSED" | "FINISHED";

export interface MonitoringFlagCounts {
  total: number;
  high: number;
  medium: number;
  low: number;
}

export interface ParticipantThresholdPause {
  monitoringId: string;
  attemptId: string;
  level: ViolationLevel;
  pausedAt: string;
  notifiedAt: string | null;
  counts: MonitoringFlagCounts;
  flags: AnomalySignalResponse[];
}

export interface MonitoringParticipantSummary {
  id: string;
  studentId: string | null;
  fullName: string;
  email: string;
  examStartedAt: string | null;
  examEndedAt: string | null;
  incidentLevel: "LOW" | "MEDIUM" | "HIGH" | "CRITICAL" | null;
  sessionDetails: string | null;
  totalViolations: number;
  invitationStatus: "NOT_INVITED" | "INVITED" | "REVOKED" | string;
  attemptsUsed: number;
  attemptStatus: "IN_PROGRESS" | "PAUSED" | "SUBMITTED" | string | null;
  lastSubmittedAt: string | null;
  status: "IN_PROGRESS" | "PAUSED" | "COMPLETED" | "NOT_STARTED" | "UNKNOWN" | string;
  resumed?: boolean;
  thresholdPause?: ParticipantThresholdPause | null;
  flagCounts?: MonitoringFlagCounts | null;
  flags?: AnomalySignalResponse[] | null;
  violationHistory?: ViolationHistoryEntry[] | null;
}

export interface MonitoringParticipantsOverview {
  participants: MonitoringParticipantSummary[];
  disqualifiedParticipants: MonitoringParticipantSummary[];
}

export interface ViolationHistoryEntry {
  id: string;
  anomalyType: string;
  questionId: number | null;
  occurredAt: string | null;
  incidentLevel: "LOW" | "MEDIUM" | "HIGH" | "CRITICAL";
}

export interface MonitoringReportSummary {
  totalStudents: number;
  studentsWithViolations: number;
  highLevelViolations: number;
  mediumLevelViolations: number;
  lowLevelViolations: number;
  studentsWithNoIssues: number;
  totalViolations: number;
  reviewerViolations: number;
  reviewerAttentions: number;
  automatedAttentions: number;
}

export interface MonitoringViolationReport {
  id: string;
  time: string | null;
  event: string;
  questionId: number | null;
  incidentLevel: ViolationLevel | null;
  description: string;
  decision: string | null;
  notes: string | null;
}

export interface MonitoringParticipantReport {
  participant: MonitoringParticipantSummary;
  examDurationMinutes: number | null;
  deviceBrowser: string | null;
  locationIp: string | null;
  reviewerViolations: number;
  reviewerAttentions: number;
  automatedAttentions: number;
  violations: MonitoringViolationReport[];
  sharedIncidentPolicy?: boolean;
}

export interface MonitoringReportResponse {
  summary: MonitoringReportSummary;
  participants: MonitoringParticipantReport[];
}

export interface MonitoringStartRequest {
  noticeDisplayedAt: string;
  participantId?: string;
}
export interface MonitoringStartResponse {
  monitoringId: string;
  attemptId: string;
  configId: string;
  appliedConfigVersion: number;
  status: MonitoringSessionStatus;
  noticeDisplayedAt: string;
  startedAt: string;
  copyPastePreventionEnabled: boolean;
  enabledFaceFocusAnomalies?: Array<FaceFocusAnomalyType | "FACE_MISMATCH">;
  faceVerificationEnabled?: boolean;
  faceVerificationIntervalSeconds?: number;
}

export interface CandidateMonitoringStatusResponse {
  monitoringId: string;
  attemptId: string;
  status: MonitoringSessionStatus;
  resumeApproved: boolean;
  reviewDeadlineAt: string | null;
  violationType: string | null;
  incidentLevel: ViolationLevel | null;
  cancellationReason: string | null;
}

export interface RiskEvaluationRule {
  ruleId: string;
  anomalyType: AnomalyType;
  metric: "COUNT" | "DURATION_SECONDS";
  unit: "EVENTS" | "SECONDS";
  metricValue: number;
  ruleLevel: ViolationLevel | null;
  newThresholdCrossed: boolean;
  evidenceIds: string[];
}

export interface RiskEvaluation {
  rules: RiskEvaluationRule[];
  overallLevel: ViolationLevel | null;
  totalViolations: number;
  pauseAtLevel: ViolationLevel | null;
  thresholdReached: boolean;
  newThresholdCrossed: boolean;
  recommendedAction: string | null;
  evidenceIds: string[];
}

export interface MonitoringStatusResponse extends MonitoringStartResponse {
  endedAt: string | null;
  riskEvaluation: RiskEvaluation | null;
}

interface ActivityEventRequestBase {
  eventKey: string;
  occurredAt: string;
  dataReliable: boolean;
}

export type ActivityEventRequest = ActivityEventRequestBase & (
  | {
      eventType: "TAB_SWITCH";
      payload: {
        source: "visibilitychange" | "fullscreenchange";
        actionId: string;
        visibilityState: "hidden" | "visible";
      };
    }
  | {
      eventType: "COPY" | "PASTE";
      payload: {
        source: "clipboard";
        actionId: string;
      };
    }
  | {
      eventType: "FACE_FOCUS";
      payload: {
        source: "face_focus";
        actionId: string;
        anomalyType: FaceFocusAnomalyType | "FACE_MISMATCH";
      };
    }
);

export interface ActivityEventHistoryResponse {
  eventId: string;
  eventKey: string;
  eventType: "COPY" | "PASTE" | "FACE_FOCUS" | "TAB_SWITCH" | "LEAVE_SCREEN" | "FOCUS_LOST" | "FOCUS_GAINED" | "DATA_GAP";
  questionId: number | null;
  occurredAt: string;
  receivedAt: string;
  payload: Record<string, unknown> | null;
  dataReliable: boolean | null;
  dataLimitationReason: string | null;
}

export interface ActivityEventResponse {
  eventId: string;
  eventKey: string;
  duplicate: boolean;
  signals: Array<{
    signalId: string;
    anomalyType: AnomalyType;
    currentLevel: ViolationLevel;
    reviewStatus: AnomalyReviewStatus | null;
    reason: string;
  }>;
  riskEvaluation: RiskEvaluation;
  monitoringDecision: MonitoringDecisionResponse | null;
}

export interface MonitoringDecisionRequest {
  requestId: string;
  action: "PAUSE" | "RESUME" | "DISQUALIFY";
  reason: string;
  decisionDetails?: Record<string, unknown> | null;
}

export interface MonitoringDecisionResponse {
  id: string;
  monitoringId: string;
  attemptId: string;
  action: "PAUSE" | "RESUME" | "DISQUALIFY";
  requestId: string;
  actorId: number | null;
  reason: string;
  previousAttemptStatus: string | null;
  newAttemptStatus: string | null;
  decisionDetails: Record<string, unknown> | null;
  decidedAt: string;
}

export interface AnomalySignalResponse {
  id: string;
  monitoringId: string;
  attemptId: string;
  anomalyType: AnomalyType;
  questionId: number | null;
  occurredAt: string;
  detectedAt: string;
  detectionReason: string;
  currentLevel: ViolationLevel;
  reviewStatus: AnomalyReviewStatus | null;
  reviewDueAt: string | null;
  createdAt: string;
}

export interface AnomalySignalDetail extends AnomalySignalResponse {
  ruleId: string | null;
  sourceEventId: string | null;
  detectionKey: string;
  appliedRuleSnapshot: Record<string, unknown> | null;
  dataLimitations: unknown;
  currentReviewResult: string | null;
  currentReviewReason: string | null;
  reviewerId: number | null;
  reviewStartedAt: string | null;
  reviewedAt: string | null;
  evidence: Array<{
    id: string;
    evidenceType: string;
    evidenceSnapshot: Record<string, unknown> | null;
    recordedAt: string;
    createdAt: string;
  }>;
  history: Array<{
    id: string;
    action: string;
    changeDetails: Record<string, unknown> | null;
    createdAt: string;
    createdBy: number | null;
  }>;
}

export interface AttemptResultReviewResponse {
  attemptId: string;
  assessmentId: string;
  attemptStatus: string;
  resultReviewStatus: "NONE" | "PENDING_REVIEW" | "APPROVED" | "INVALIDATED";
  reviewSignalIds: string[];
  pendingSignalIds: string[];
  latestDecisionId: string | null;
  decidedAt: string | null;
}

export interface AttemptResultDecisionRequest {
  decisionType: "APPROVE_RESULT" | "INVALIDATE_RESULT";
  reason: string;
  decisionDetails?: Record<string, unknown> | null;
  signalIds: string[];
  requestId: string;
}

export interface PageResponse<T> {
  content: T[];
  number: number;
  size: number;
  totalElements: number;
  totalPages: number;
  first: boolean;
  last: boolean;
}

export interface MonitoringAlertMessage {
  alertId: string;
  eventType: "SIGNAL_DETECTED" | "REVIEW_STATUS_CHANGED" | "ATTEMPT_STATUS_CHANGED" | "SNAPSHOT";
  monitoringId: string;
  attemptId: string;
  signalId: string | null;
  anomalyType: AnomalyType | null;
  level: ViolationLevel | null;
  count: number | null;
  timestamp: string;
  attemptStatus: string | null;
  reason: string | null;
  reviewStatus: AnomalyReviewStatus | null;
  monitoringStatus: MonitoringSessionStatus | null;
  riskEvaluation: RiskEvaluation | null;
  signals: Array<{
    signalId: string;
    anomalyType: AnomalyType;
    level: ViolationLevel;
    count: number | null;
    timestamp: string;
    reason: string;
    reviewStatus: AnomalyReviewStatus | null;
  }>;
}
