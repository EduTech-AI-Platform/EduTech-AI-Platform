import axios from "axios";
import { MONITORING_VIOLATION_LEVELS } from "@/features/testmanagement/types";
import type {
  MonitoringConfigCreateRequest,
  MonitoringConfigResponse,
  MonitoringConfigUpdateRequest,
  MonitoringConfigForm,
  MonitoringRuleRequest,
} from "@/features/testmanagement/types";

const uuidPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export function isValidAssessmentUuid(value: string): boolean {
  return uuidPattern.test(value.trim());
}

const parseOptionalId = (value: string, label: string): number | null => {
  if (!value.trim()) return null;
  const id = Number(value);
  if (!Number.isSafeInteger(id) || id < 0) throw new Error(`${label} must be a valid integer.`);
  return id;
};

export function toMonitoringConfigForm(config: MonitoringConfigResponse): MonitoringConfigForm {
  const levels = [...MONITORING_VIOLATION_LEVELS];
  const incidentLevelIndex = config.incidentLevel ? levels.indexOf(config.incidentLevel) : -1;
  const legacyThresholds = config.totalViolationThreshold && incidentLevelIndex >= 0
    ? (() => {
      const firstThreshold = Math.max(1, config.totalViolationThreshold! - incidentLevelIndex);
      return Object.fromEntries(levels.map((level, index) => [level, firstThreshold + index])) as Record<(typeof levels)[number], number>;
    })()
    : null;
  const configuredThresholds = config.totalViolationLevelThresholds ?? legacyThresholds;
  const enabledByType = new Map(config.rules.map((rule) => [rule.anomalyType, rule.enabled && rule.isActive]));

  return {
    assessmentId: config.assessmentId,
    enabled: config.enabled,
    reviewEnabled: config.reviewEnabled,
    reviewTimeLimitMinutes: config.reviewTimeLimitMinutes,
    noticeContent: config.noticeContent ?? "",
    responsibleUserId: config.responsibleUserId?.toString() ?? "",
    totalViolationLevelThresholds: {
      LOW: String(configuredThresholds?.LOW ?? 1),
      MEDIUM: String(configuredThresholds?.MEDIUM ?? 2),
      HIGH: String(configuredThresholds?.HIGH ?? 3),
      CRITICAL: String(configuredThresholds?.CRITICAL ?? 5),
    },
    pauseAtLevel: config.pauseAtLevel ?? "",
    rules: [
      { anomalyType: "SCREEN_EXIT", enabled: enabledByType.get("SCREEN_EXIT") ?? false },
      { anomalyType: "COPY_PASTE", enabled: enabledByType.get("COPY_PASTE") ?? false },
      { anomalyType: "MULTIPLE_FACES", enabled: enabledByType.get("MULTIPLE_FACES") ?? false },
      { anomalyType: "FACE_MISSING", enabled: enabledByType.get("FACE_MISSING") ?? false },
      { anomalyType: "HEAD_TURN", enabled: enabledByType.get("HEAD_TURN") ?? false },
      { anomalyType: "FACE_MISMATCH", enabled: enabledByType.get("FACE_MISMATCH") ?? false },
    ],
    faceVerificationIntervalSeconds: String(
      config.rules.find((rule) => rule.anomalyType === "FACE_MISMATCH")?.parameters.verificationIntervalSeconds ?? 5,
    ),
    permissions: config.permissions.map((permission) => ({
      userId: String(permission.userId),
      permission: permission.permission,
    })),
  };
}

export function toMonitoringConfigRequest(form: MonitoringConfigForm): MonitoringConfigCreateRequest;
export function toMonitoringConfigRequest(form: MonitoringConfigForm, configVersion: number): MonitoringConfigUpdateRequest;
export function toMonitoringConfigRequest(
  form: MonitoringConfigForm,
  configVersion?: number,
): MonitoringConfigCreateRequest | MonitoringConfigUpdateRequest {
  const assessmentId = form.assessmentId.trim();
  if (!isValidAssessmentUuid(assessmentId)) throw new Error("Enter a valid Assessment UUID.");

  const parseViolationThreshold = (level: (typeof MONITORING_VIOLATION_LEVELS)[number]) => {
    const threshold = Number(form.totalViolationLevelThresholds[level]);
    if (!Number.isSafeInteger(threshold) || threshold < 1 || threshold > 1_000_000) {
      throw new Error(`${level} Total Violations threshold must be an integer between 1 and 1000000.`);
    }
    return threshold;
  };
  const totalViolationLevelThresholds: MonitoringConfigCreateRequest["totalViolationLevelThresholds"] = {
    LOW: parseViolationThreshold("LOW"),
    MEDIUM: parseViolationThreshold("MEDIUM"),
    HIGH: parseViolationThreshold("HIGH"),
    CRITICAL: parseViolationThreshold("CRITICAL"),
  };
  for (let index = 1; index < MONITORING_VIOLATION_LEVELS.length; index += 1) {
    const previousLevel = MONITORING_VIOLATION_LEVELS[index - 1];
    const level = MONITORING_VIOLATION_LEVELS[index];
    if (totalViolationLevelThresholds[level] <= totalViolationLevelThresholds[previousLevel]) {
      throw new Error("Total Violations thresholds must increase from LOW through CRITICAL.");
    }
  }

  const ruleTypes = form.rules.map((rule) => rule.anomalyType);
  if (new Set(ruleTypes).size !== ruleTypes.length) {
    throw new Error("Each activity type can only be added once.");
  }

  const rules: MonitoringConfigCreateRequest["rules"] = form.rules.map((rule) => {
    const parameters: MonitoringRuleRequest["parameters"] = {
      metric: "COUNT",
      unit: "EVENTS",
      ...(rule.anomalyType === "FACE_MISMATCH"
        ? { verificationIntervalSeconds: Number(form.faceVerificationIntervalSeconds) }
        : {}),
    };
    return {
      anomalyType: rule.anomalyType,
      enabled: rule.enabled,
      parameters,
    };
  });

  const faceVerificationIntervalSeconds = Number(form.faceVerificationIntervalSeconds);
  if (!Number.isSafeInteger(faceVerificationIntervalSeconds) || faceVerificationIntervalSeconds < 1 || faceVerificationIntervalSeconds > 60) {
    throw new Error("Face verification interval must be an integer between 1 and 60 seconds.");
  }

  if (form.enabled && !rules.some((rule) => rule.enabled)) {
    throw new Error("Enable at least one detection rule when monitoring is enabled.");
  }

  const screenExitRule = form.rules.find((rule) => rule.anomalyType === "SCREEN_EXIT");
  const hasPauseableScreenExitRule = Boolean(screenExitRule?.enabled);
  if (form.pauseAtLevel && !hasPauseableScreenExitRule) {
    throw new Error("Automatic pause requires Screen Exit Detection to be enabled.");
  }
  const permissions = form.permissions.map((item) => {
    const userId = parseOptionalId(item.userId, "User ID");
    if (userId === null) throw new Error("Enter a user ID for each permission.");
    return { userId, permission: item.permission };
  });

  const request: MonitoringConfigCreateRequest = {
    assessmentId,
    enabled: form.enabled,
    reviewEnabled: form.reviewEnabled ?? true,
    noticeContent: form.noticeContent.trim(),
    responsibleUserId: parseOptionalId(form.responsibleUserId, "Responsible User ID"),
    reviewTimeLimitMinutes: form.reviewTimeLimitMinutes ?? 30,
    totalViolationLevelThresholds,
    ...(form.pauseAtLevel ? { pauseAtLevel: form.pauseAtLevel } : {}),
    rules,
    permissions,
  };
  return configVersion === undefined ? request : { ...request, configVersion };
}

export function getMonitoringConfigErrorMessage(error: unknown, fallback: string): string {
  if (axios.isAxiosError(error)) {
    const responseData = error.response?.data;
    if (typeof responseData === "object" && responseData !== null) {
      const data = responseData as { message?: unknown; detail?: unknown; errors?: unknown };
      if (typeof data.errors === "object" && data.errors !== null) {
        const validationMessages = Object.entries(data.errors as Record<string, unknown>).flatMap(([field, value]) => {
          const messages = Array.isArray(value) ? value : [value];
          return messages
            .filter((message): message is string => typeof message === "string" && Boolean(message.trim()))
            .map((message) => `${field}: ${message}`);
        });
        if (validationMessages.length > 0) return validationMessages.join(" · ");
      }
      if (typeof data.message === "string" && data.message.trim()) return data.message;
      if (typeof data.detail === "string" && data.detail.trim()) return data.detail;
    }
    if (!error.response) return "Could not connect to the Monitoring API. Check that the local backend is running.";
    return fallback;
  }

  return error instanceof Error && error.message ? error.message : fallback;
}
