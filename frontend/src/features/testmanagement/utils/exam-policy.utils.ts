import type { PolicyRule, PolicyRuleType } from "../types/exam-policy";

export const policyToastOptions = { duration: 8000, closeButton: true };

export function policyNameError(name: string): string | undefined {
  if (!name.trim()) return "Policy name is required.";
  if (name.length > 255) return "Policy name must not exceed 255 characters.";
}
export function policyDescriptionError(description: string): string | undefined {
  if (description.length > 500) return "Description must not exceed 500 characters.";
}
export function policyTenantError(tenant: string): string | undefined {
  if (!tenant.trim() || !Number.isSafeInteger(Number(tenant))) return "Enter a valid integer tenant ID.";
  if (Number(tenant) <= 0) return "Tenant ID must be greater than 0.";
}

export const policyRuleLabels: Record<PolicyRuleType, string> = {
  ATTEMPT_LIMIT: "Attempt limit", RANDOMIZE_QUESTIONS: "Randomize questions",
  SCORING: "Rubric scoring",
  RANDOMIZE_OPTIONS: "Randomize answers", LATE_ENTRY: "Late entry",
  REQUIRE_FULLSCREEN: "Require fullscreen", MONITOR_TAB_SWITCH: "Monitor tab switches",
  HANDLE_VIOLATION: "Violation handling", SCORE_VISIBILITY: "Score visibility", ANSWER_VISIBILITY: "Answer visibility",
};
export const visibilityModes = {
  AFTER_SUBMIT: "After submission", AFTER_EXAM_CLOSE: "After the assessment closes",
  AT_TIME: "At a scheduled time", MANUAL: "Manual release", NEVER: "Never",
};
export function newPolicyRule(type: PolicyRuleType): PolicyRule {
  switch (type) {
    case "SCORING": return { type, config: { rubricId: "", versionNumber: null } };
    case "ATTEMPT_LIMIT": return { type, config: { maxAttempts: 1 } };
    case "LATE_ENTRY": return { type, config: { mode: "GRACE_PERIOD", graceMinutes: 15 } };
    case "HANDLE_VIOLATION": return { type, config: { action: "MANUAL_REVIEW", threshold: 3 } };
    case "SCORE_VISIBILITY": case "ANSWER_VISIBILITY": return { type, config: { mode: "MANUAL" } };
    default: return { type, config: null };
  }
}
export function policyRuleErrors(rule: PolicyRule): Record<string, string> {
  const errors: Record<string, string> = {};
  const config = rule.config;
  if (rule.type === "MONITOR_TAB_SWITCH") return { config: "Configure tab monitoring in Monitoring, not in new Exam Policies." };
  if (["RANDOMIZE_QUESTIONS", "RANDOMIZE_OPTIONS", "REQUIRE_FULLSCREEN"].includes(rule.type)) {
    return config == null ? {} : { config: "This rule does not accept configuration." };
  }
  if (!config || typeof config !== "object" || Array.isArray(config)) return { config: "Configuration is required." };
  const allowed = rule.type === "SCORING" ? ["rubricId", "versionNumber"]
    : rule.type === "ATTEMPT_LIMIT" ? ["maxAttempts"] : rule.type === "LATE_ENTRY" ? ["mode", "graceMinutes"]
    : rule.type === "HANDLE_VIOLATION" ? ["action", "threshold"] : ["mode", "releaseAt"];
  if (Object.keys(config).some((key) => !allowed.includes(key))) errors.config = "Configuration contains an unknown field.";
  const integer = (field: string) => {
    const value = config[field];
    if (typeof value !== "number" || !Number.isInteger(value) || value < 1 || value > 2147483647)
      errors[field] = "Enter a whole number between 1 and 2147483647.";
  };
  if (rule.type === "SCORING") {
    if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(String(config.rubricId))) errors.rubricId = "Select a rubric.";
    integer("versionNumber");
    if (errors.versionNumber) errors.versionNumber = "Select a valid rubric version.";
  }
  if (rule.type === "ATTEMPT_LIMIT") integer("maxAttempts");
  if (rule.type === "LATE_ENTRY") {
    if (!["GRACE_PERIOD", "ALLOW_UNTIL_CLOSE"].includes(String(config.mode))) errors.mode = "Select a valid late-entry mode.";
    if (config.mode === "GRACE_PERIOD" || config.graceMinutes != null) integer("graceMinutes");
    if (config.mode === "ALLOW_UNTIL_CLOSE" && config.graceMinutes != null) errors.graceMinutes = "Grace minutes must be empty for this mode.";
  }
  if (rule.type === "HANDLE_VIOLATION") {
    if (!["MANUAL_REVIEW", "AUTO_SUBMIT", "TERMINATE_ATTEMPT"].includes(String(config.action))) errors.action = "Select a valid action.";
    integer("threshold");
  }
  if (rule.type === "SCORE_VISIBILITY" || rule.type === "ANSWER_VISIBILITY") {
    if (!Object.prototype.hasOwnProperty.call(visibilityModes, config.mode as string)) errors.mode = "Select a valid release mode.";
    if (config.mode === "AT_TIME" && (typeof config.releaseAt !== "string" || !config.releaseAt.trim() || Number.isNaN(Date.parse(config.releaseAt))))
      errors.releaseAt = "Select a valid release date and time.";
    if (config.mode !== "AT_TIME" && config.releaseAt != null) errors.releaseAt = "Release time must be empty for this mode.";
  }
  return errors;
}
export function validatePolicyRules(rules: PolicyRule[]): string | null {
  if (new Set(rules.map((rule) => rule.type)).size !== rules.length) return "Each rule type can only be selected once.";
  for (const rule of rules) {
    const error = Object.values(policyRuleErrors(rule))[0];
    if (error) return policyRuleLabels[rule.type] + ": " + error;
  }
  return null;
}
export function describePolicyRule(rule: PolicyRule, rubricTitle?: string): string {
  const config = rule.config;
  if (rule.type === "SCORING") return `${rubricTitle || "Rubric"} · version ${config?.versionNumber ?? "not selected"}`;
  if (rule.type === "ATTEMPT_LIMIT") return `${config?.maxAttempts} attempt(s)`;
  if (rule.type === "LATE_ENTRY") return config?.mode === "GRACE_PERIOD" ? `Grace period: ${config.graceMinutes} minutes` : "Allowed until closing time";
  if (rule.type === "HANDLE_VIOLATION") {
    const action = { MANUAL_REVIEW: "Manual review", AUTO_SUBMIT: "Submit current answers", TERMINATE_ATTEMPT: "End attempt and discard results" };
    return `${config?.threshold} violation(s) · ${action[config?.action as keyof typeof action] ?? config?.action}`;
  }
  if (rule.type === "SCORE_VISIBILITY" || rule.type === "ANSWER_VISIBILITY")
    return config?.mode === "AT_TIME" ? new Date(String(config.releaseAt)).toLocaleString("en-GB")
      : visibilityModes[config?.mode as keyof typeof visibilityModes] ?? String(config?.mode);
  return "Enabled";
}
