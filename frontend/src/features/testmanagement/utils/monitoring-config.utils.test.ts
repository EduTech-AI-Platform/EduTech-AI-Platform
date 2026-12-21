import { describe, expect, it } from "vitest";
import type { MonitoringConfigResponse } from "../types/monitoring_config";
import { toMonitoringConfigForm, toMonitoringConfigRequest } from "./monitoring-config.utils";

function configuration(enabled = true, isActive = true): MonitoringConfigResponse {
  return {
    id: "config", assessmentId: "3fa85f64-5717-4562-b3fc-2c963f66afa6",
    isActive: true, enabled: true, reviewEnabled: true, reviewTimeLimitMinutes: 45,
    noticeContent: "Notice", responsibleUserId: 9, configVersion: 4,
    createdAt: "", updatedAt: "", createdBy: 1, updatedBy: 1,
    totalViolationLevelThresholds: { LOW: 1, MEDIUM: 3, HIGH: 5, CRITICAL: 7 },
    totalViolationThreshold: null, incidentLevel: null, pauseAtLevel: "HIGH",
    rules: [{ id: "screen", isActive, enabled, anomalyType: "SCREEN_EXIT",
      thresholdModel: "LEVELS", parameters: { metric: "COUNT", unit: "EVENTS" },
      createdAt: "", updatedAt: "", createdBy: 1, updatedBy: 1 }],
    permissions: [{ id: "permission", userId: 12, permission: "VIEW", isActive: true,
      createdAt: "", updatedAt: "", createdBy: 1, updatedBy: 1 }],
  };
}

describe("monitoring configuration migration", () => {
  it("keeps an enabled screen rule and automatic pause when loading and saving", () => {
    const config = configuration();
    const request = toMonitoringConfigRequest(toMonitoringConfigForm(config), config.configVersion);
    expect(request.rules.find((rule) => rule.anomalyType === "SCREEN_EXIT")?.enabled).toBe(true);
    expect(request).toMatchObject({ configVersion: 4, pauseAtLevel: "HIGH",
      totalViolationLevelThresholds: config.totalViolationLevelThresholds,
      reviewEnabled: true, reviewTimeLimitMinutes: 45, responsibleUserId: 9,
      permissions: [{ userId: 12, permission: "VIEW" }] });
  });

  it.each([[false, true], [true, false], [false, false]])(
    "does not re-enable a disabled or inactive rule (%s, %s)", (enabled, active) => {
      expect(toMonitoringConfigForm(configuration(enabled, active)).rules
        .find((rule) => rule.anomalyType === "SCREEN_EXIT")?.enabled).toBe(false);
    },
  );

  it("keeps legacy total threshold conversion and does not invent a missing rule", () => {
    const config = configuration();
    config.rules = [];
    config.totalViolationLevelThresholds = null;
    config.totalViolationThreshold = 5;
    config.incidentLevel = "HIGH";
    const form = toMonitoringConfigForm(config);
    expect(form.rules.find((rule) => rule.anomalyType === "SCREEN_EXIT")?.enabled).toBe(false);
    expect(form.totalViolationLevelThresholds).toEqual({ LOW: "3", MEDIUM: "4", HIGH: "5", CRITICAL: "6" });
  });
});
