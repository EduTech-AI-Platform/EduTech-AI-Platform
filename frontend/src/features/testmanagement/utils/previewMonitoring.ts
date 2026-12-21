import { MONITORING_VIOLATION_LEVELS as levels } from "../types/monitoring_config";
import type { ConfigurableAnomalyType, MonitoringConfigResponse, ViolationLevel } from "../types/monitoring_config";

export interface PreviewViolation {
  eventKey: string;
  anomalyType: ConfigurableAnomalyType;
}

export function createPreviewMonitoring() {
  return {
    occurrences: [] as PreviewViolation[],
    keys: new Set<string>(),
    handled: new Set<string>(),
    windowStart: 0,
    paused: false,
  };
}
export type PreviewMonitoring = ReturnType<typeof createPreviewMonitoring>;

// Shared totals are attempt-wide on the server. Resume starts a new risk window
// and clears handled checkpoints, but retains historical occurrences and keys.
export function resumePreviewMonitoring(state: PreviewMonitoring) {
  state.windowStart = state.occurrences.length;
  state.handled.clear();
  state.paused = false;
}

export function recordPreviewViolation(state: PreviewMonitoring, config: MonitoringConfigResponse | null | undefined,
  event: PreviewViolation, active: boolean): boolean {
  if (!active || state.paused || !config?.isActive || !config.enabled || state.keys.has(event.eventKey)) return false;
  const rule = config.rules.find((item) => item.isActive && item.enabled && item.anomalyType === event.anomalyType);
  if (!rule) return false;
  state.keys.add(event.eventKey);
  state.occurrences.push(event);
  if (!config.reviewEnabled || !config.pauseAtLevel) return false;

  const pauseRank = levels.indexOf(config.pauseAtLevel);
  const shared = config.totalViolationLevelThresholds
    ?? (config.totalViolationThreshold && config.incidentLevel
      ? { [config.incidentLevel]: config.totalViolationThreshold } : null);
  const eligible: string[] = [];
  if (shared) {
    for (const level of levels.slice(pauseRank)) {
      const threshold = (shared as Partial<Record<ViolationLevel, number>>)[level];
      if (threshold && state.occurrences.length >= threshold
        && state.occurrences[threshold - 1].anomalyType !== "COPY_PASTE" && !state.handled.has(level)) {
        eligible.push(level);
      }
    }
  } else {
    for (const candidate of config.rules.filter((item) => item.isActive && item.enabled && item.anomalyType !== "COPY_PASTE")) {
      const count = state.occurrences.slice(state.windowStart).filter((item) => item.anomalyType === candidate.anomalyType).length;
      const thresholds = candidate.parameters.levelThresholds as Partial<Record<ViolationLevel, number>> | undefined;
      for (const level of levels.slice(pauseRank)) {
        const threshold = thresholds?.[level]
          ?? (candidate.parameters.level === level ? Number(candidate.parameters.threshold) : undefined);
        const key = `${candidate.anomalyType}:${level}`;
        if (threshold && count >= threshold && !state.handled.has(key)) eligible.push(key);
      }
    }
  }
  for (const key of eligible) state.handled.add(key);
  state.paused = eligible.length > 0;
  return state.paused;
}
