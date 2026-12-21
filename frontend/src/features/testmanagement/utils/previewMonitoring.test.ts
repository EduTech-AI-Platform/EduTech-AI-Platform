import { describe, expect, it } from "vitest";
import type { ConfigurableAnomalyType, MonitoringConfigResponse } from "../types/monitoring_config";
import { createPreviewMonitoring, recordPreviewViolation, resumePreviewMonitoring } from "./previewMonitoring";

export function configuration(): MonitoringConfigResponse {
  return {
    id: "config", assessmentId: "exam", isActive: true, enabled: true,
    reviewEnabled: true, reviewTimeLimitMinutes: 30, configVersion: 1, noticeContent: "",
    responsibleUserId: null, createdAt: "", updatedAt: "", createdBy: 1, updatedBy: 1,
    totalViolationLevelThresholds: { LOW: 1, MEDIUM: 2, HIGH: 3, CRITICAL: 5 },
    totalViolationThreshold: null, incidentLevel: null, pauseAtLevel: "MEDIUM", permissions: [],
    rules: (["SCREEN_EXIT", "COPY_PASTE", "FACE_MISMATCH", "MULTIPLE_FACES", "FACE_MISSING", "HEAD_TURN"] as const)
      .map((anomalyType) => ({ id: anomalyType, anomalyType, isActive: true, enabled: true,
        createdAt: "", updatedAt: "", createdBy: 1, updatedBy: 1, thresholdModel: "LEVELS", parameters: {} })),
  };
}

describe("preview parity with backend shared violation decisions", () => {
  it("counts clipboard events but requires non-clipboard evidence at the crossed threshold", () => {
    const state = createPreviewMonitoring();
    const config = configuration();
    const add = (key: string, anomalyType: ConfigurableAnomalyType) =>
      recordPreviewViolation(state, config, { eventKey: key, anomalyType }, true);
    expect(add("copy1", "COPY_PASTE")).toBe(false);
    expect(add("copy2", "COPY_PASTE")).toBe(false);
    expect(state.occurrences).toHaveLength(2);
    expect(add("face3", "FACE_MISMATCH")).toBe(true);
    expect(state.handled.has("HIGH")).toBe(true);
  });

  it("does not replace clipboard threshold evidence with a later face event", () => {
    const state = createPreviewMonitoring();
    const config = { ...configuration(), totalViolationLevelThresholds: null,
      totalViolationThreshold: 2, incidentLevel: "MEDIUM" as const };
    for (const [eventKey, anomalyType] of [["1", "COPY_PASTE"], ["2", "COPY_PASTE"], ["3", "FACE_MISMATCH"]] as const) {
      expect(recordPreviewViolation(state, config, { eventKey, anomalyType }, true)).toBe(false);
    }
  });

  it("ignores disabled, inactive, duplicate and paused events", () => {
    const state = createPreviewMonitoring();
    const config = configuration();
    config.rules[0].enabled = false;
    config.rules[2].isActive = false;
    for (const anomalyType of ["SCREEN_EXIT", "FACE_MISMATCH"] as const) {
      expect(recordPreviewViolation(state, config, { eventKey: anomalyType, anomalyType }, true)).toBe(false);
    }
    expect(recordPreviewViolation(state, config, { eventKey: "inactive", anomalyType: "COPY_PASTE" }, false)).toBe(false);
    const event = { eventKey: "copy", anomalyType: "COPY_PASTE" as const };
    recordPreviewViolation(state, config, event, true);
    recordPreviewViolation(state, config, event, true);
    expect(state.occurrences).toHaveLength(1);
    expect(recordPreviewViolation(state, config, { eventKey: "face", anomalyType: "MULTIPLE_FACES" }, true)).toBe(true);
    recordPreviewViolation(state, config, { eventKey: "later", anomalyType: "HEAD_TURN" }, true);
    expect(state.occurrences).toHaveLength(2);
  });

  it("retains attempt-wide totals and resets checkpoints on resume, matching the server", () => {
    const state = createPreviewMonitoring();
    const config = configuration();
    recordPreviewViolation(state, config, { eventKey: "1", anomalyType: "COPY_PASTE" }, true);
    expect(recordPreviewViolation(state, config, { eventKey: "2", anomalyType: "FACE_MISSING" }, true)).toBe(true);
    resumePreviewMonitoring(state);
    expect(state.occurrences).toHaveLength(2);
    expect(state.handled.size).toBe(0);
    // Historical eligible threshold evidence remains eligible, including on a
    // later clipboard event. This is the server's existing global-total policy.
    expect(recordPreviewViolation(state, config, { eventKey: "3", anomalyType: "COPY_PASTE" }, true)).toBe(true);
  });

  it("continues logging when review is disabled", () => {
    const config = { ...configuration(), reviewEnabled: false };
    const state = createPreviewMonitoring();
    for (let index = 0; index < 6; index++) {
      expect(recordPreviewViolation(state, config, { eventKey: String(index), anomalyType: "FACE_MISMATCH" }, true)).toBe(false);
    }
    expect(state.occurrences).toHaveLength(6);
  });
});
