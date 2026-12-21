export type FaceFocusAnomalyType = "MULTIPLE_FACES" | "FACE_MISSING" | "HEAD_TURN";
export type AnomalyType = "SCREEN_EXIT" | "TAB_SWITCH" | "LEAVE_SCREEN" | "AWAY_TOO_LONG" | "COPY_PASTE" | "FACE_MISMATCH" | FaceFocusAnomalyType;
export type ConfigurableAnomalyType = "SCREEN_EXIT" | "COPY_PASTE" | "FACE_MISMATCH" | FaceFocusAnomalyType;
export type MonitoringPermission = "VIEW" | "REVIEW" | "CONFIGURE" | "DECIDE";
export const MONITORING_VIOLATION_LEVELS = ["LOW", "MEDIUM", "HIGH", "CRITICAL"] as const;
export type ViolationLevel = (typeof MONITORING_VIOLATION_LEVELS)[number];
export type MonitoringThresholdModel = "SINGLE_LEVEL_THRESHOLD" | "LEVELS" | "LEGACY_SINGLE_THRESHOLD";

export interface MonitoringLevelThresholds {
  LOW: number;
  MEDIUM: number;
  HIGH: number;
  CRITICAL: number;
}

export interface MonitoringLevelRuleParameters {
  metric: "COUNT" | "DURATION_SECONDS";
  unit: "EVENTS" | "SECONDS";
  levelThresholds: MonitoringLevelThresholds;
}

export interface MonitoringSingleLevelRuleParameters {
  metric: "COUNT" | "DURATION_SECONDS";
  unit: "EVENTS" | "SECONDS";
  level: ViolationLevel;
  threshold: number;
}

export interface MonitoringDetectionRuleParameters {
  metric?: "COUNT" | "DURATION_SECONDS";
  unit?: "EVENTS" | "SECONDS";
  awayDurationThresholdSeconds?: number;
  verificationIntervalSeconds?: number;
}

export type MonitoringRuleParameters =
  | MonitoringDetectionRuleParameters
  | MonitoringSingleLevelRuleParameters
  | MonitoringLevelRuleParameters
  | { switchCountThreshold?: number; awayDurationThresholdSeconds?: number };

export interface MonitoringRuleRequest {
  anomalyType: ConfigurableAnomalyType;
  enabled: boolean;
  parameters: MonitoringRuleParameters;
}

export interface MonitoringPermissionRequest {
  userId: number;
  permission: MonitoringPermission;
}

export interface MonitoringConfigCreateRequest {
  assessmentId: string;
  enabled: boolean;
  reviewEnabled: boolean;
  noticeContent: string;
  responsibleUserId: number | null;
  reviewTimeLimitMinutes: number;
  totalViolationLevelThresholds: MonitoringLevelThresholds;
  pauseAtLevel?: ViolationLevel;
  rules: MonitoringRuleRequest[];
  permissions: MonitoringPermissionRequest[];
}

export interface MonitoringConfigUpdateRequest extends MonitoringConfigCreateRequest {
  configVersion: number;
}

export interface MonitoringRuleResponse {
  id: string;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
  createdBy: number;
  updatedBy: number;
  anomalyType: AnomalyType;
  enabled: boolean;
  thresholdModel: MonitoringThresholdModel;
  parameters: Record<string, unknown>;
}

export interface MonitoringPermissionResponse {
  id: string;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
  createdBy: number;
  updatedBy: number;
  userId: number;
  permission: MonitoringPermission;
}

export interface MonitoringConfigResponse {
  id: string;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
  createdBy: number;
  updatedBy: number;
  assessmentId: string;
  enabled: boolean;
  reviewEnabled: boolean;
  noticeContent: string | null;
  responsibleUserId: number | null;
  reviewTimeLimitMinutes: number;
  totalViolationLevelThresholds?: MonitoringLevelThresholds | null;
  /** Legacy policy fields retained for configurations created before shared level thresholds. */
  totalViolationThreshold: number | null;
  incidentLevel: ViolationLevel | null;
  pauseAtLevel: ViolationLevel | null;
  configVersion: number;
  rules: MonitoringRuleResponse[];
  permissions: MonitoringPermissionResponse[];
}

export interface MonitoringRuleForm {
  anomalyType: ConfigurableAnomalyType;
  enabled: boolean;
}

export interface MonitoringPermissionForm {
  userId: string;
  permission: MonitoringPermission;
}

export interface MonitoringConfigForm {
  assessmentId: string;
  enabled: boolean;
  /** Preserved in the request although review settings are not editable in this form. */
  reviewEnabled?: boolean;
  reviewTimeLimitMinutes?: number;
  noticeContent: string;
  responsibleUserId: string;
  totalViolationLevelThresholds: Record<ViolationLevel, string>;
  pauseAtLevel: ViolationLevel | "";
  faceVerificationIntervalSeconds: string;
  rules: MonitoringRuleForm[];
  permissions: MonitoringPermissionForm[];
}
