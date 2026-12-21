import { deliveries, validResultPolicy } from "./interview-results";
import { normalizePolicyNetwork } from "./policy-access.utils";
import type { ConfigurablePolicyRule, PolicyRule, PolicyRuleType } from "../types/exam-policy";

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
  RANDOMIZE_OPTIONS: "Randomize answers", LATE_ENTRY: "Late entry",
  REQUIRE_FULLSCREEN: "Require fullscreen", SCORE_VISIBILITY: "Score visibility", ANSWER_VISIBILITY: "Answer visibility",
  ENTRY_VERIFICATION: "Entry verification", SCORE_AGGREGATION: "Score across attempts",
  INTERVIEW_RECORDING: "AI interview recording",
  IP_RESTRICTION: "IP restriction", CANDIDATE_AGREEMENT: "Candidate agreement",
};
export const scoreAggregationModes = {
  LATEST: "Latest attempt", HIGHEST: "Highest score", FIRST: "First attempt", AVERAGE: "Average of all attempts",
};
export function allowsSeveralAttempts(rules: PolicyRule[]): boolean {
  const limit = rules.find((rule) => rule.type === "ATTEMPT_LIMIT")?.config?.maxAttempts;
  return typeof limit === "number" && Number.isInteger(limit) && limit > 1;
}
export function withoutUnusedAggregation(rules: PolicyRule[]): PolicyRule[] {
  return allowsSeveralAttempts(rules) ? rules : rules.filter((rule) => rule.type !== "SCORE_AGGREGATION");
}

export const entryVerificationModes = {
  OPEN: "Anyone with the link can start", CODE: "A teacher-issued code is required to start",
};
export const visibilityModes = {
  AFTER_SUBMIT: "After submission", AFTER_EXAM_CLOSE: "After the assessment closes",
  AT_TIME: "At a scheduled time", NEVER: "Never",
};
export function newPolicyRule(type: PolicyRuleType): PolicyRule {
  switch (type) {
    case "IP_RESTRICTION": return { type, config: { allowedNetworks: [] } };
    case "CANDIDATE_AGREEMENT": return { type, config: { text: "" } };
    case "ATTEMPT_LIMIT": return { type, config: { maxAttempts: 1 } };
    case "LATE_ENTRY": return { type, config: { mode: "GRACE_PERIOD", graceMinutes: 15 } };
    case "SCORE_VISIBILITY": case "ANSWER_VISIBILITY": return { type, config: { mode: "AFTER_SUBMIT" } };
    case "ENTRY_VERIFICATION": return { type, config: { mode: "CODE" } };
    case "SCORE_AGGREGATION": return { type, config: { mode: "LATEST" } };
    case "INTERVIEW_RECORDING": return { type, config: { saveVideoRecording: false, saveAudioRecording: false, compressAfterDays: null } };
    default: return { type, config: null };
  }
}
export function policyRuleErrors(rule: PolicyRule): Record<string, string> {
  const errors: Record<string, string> = {};
  const config = rule.config;
  if (!Object.prototype.hasOwnProperty.call(policyRuleLabels, rule.type)) return {};
  if (["RANDOMIZE_QUESTIONS", "RANDOMIZE_OPTIONS", "REQUIRE_FULLSCREEN"].includes(rule.type)) {
    return config == null ? {} : { config: "This rule does not accept configuration." };
  }
  if (!config || typeof config !== "object" || Array.isArray(config)) return { config: "Configuration is required." };
  const allowed = rule.type === "ATTEMPT_LIMIT" ? ["maxAttempts"] : rule.type === "LATE_ENTRY" ? ["mode", "graceMinutes"]
    : rule.type === "IP_RESTRICTION" ? ["allowedNetworks"] : rule.type === "CANDIDATE_AGREEMENT" ? ["text"]
    : rule.type === "INTERVIEW_RECORDING" ? ["saveVideoRecording", "saveAudioRecording", "compressAfterDays", "allowCandidateReplay", "resultPolicy"]
    : rule.type === "ENTRY_VERIFICATION" || rule.type === "SCORE_AGGREGATION" ? ["mode"] : ["mode", "releaseAt"];
  if (Object.keys(config).some((key) => !allowed.includes(key))) errors.config = "Configuration contains an unknown field.";
  const integer = (field: string) => {
    const value = config[field];
    if (typeof value !== "number" || !Number.isInteger(value) || value < 1 || value > 2147483647)
      errors[field] = "Enter a whole number between 1 and 2147483647.";
  };
  if (rule.type === "IP_RESTRICTION") {
    const networks = config.allowedNetworks;
    if (!Array.isArray(networks) || networks.some((network) => typeof network !== "string"))
      errors.allowedNetworks = "Enter IPv4, IPv6 or CIDR addresses, one per line.";
    else {
      const entries = networks.filter((network) => network.trim());
      if (!entries.length) errors.allowedNetworks = "Enter at least one allowed IP address or network.";
      else if (entries.some((network) => !normalizePolicyNetwork(network)))
        errors.allowedNetworks = "Use valid IPv4, IPv6 or CIDR literals. Hostnames, wildcards, ports and scopes are not supported.";
    }
  }
  if (rule.type === "CANDIDATE_AGREEMENT" && (typeof config.text !== "string" || !config.text.trim()))
    errors.text = "Enter the agreement text.";
  if (rule.type === "ATTEMPT_LIMIT") integer("maxAttempts");
  if (rule.type === "INTERVIEW_RECORDING") {
    for (const flag of ["saveVideoRecording", "saveAudioRecording"]) {
      if (typeof config[flag] !== "boolean") errors[flag] = "Choose whether to save this recording.";
    }
    if (config.resultPolicy !== undefined && !validResultPolicy(config.resultPolicy, config.allowCandidateReplay === true))
      errors.resultPolicy = "Check access limits and select at least one report field when sharing.";
    if (config.allowCandidateReplay !== undefined && typeof config.allowCandidateReplay !== "boolean")
      errors.allowCandidateReplay = "Choose whether candidates can replay their recording.";
    if (config.allowCandidateReplay === true && !config.saveAudioRecording && !config.saveVideoRecording)
      errors.allowCandidateReplay = "Enable audio or video recording before allowing replay.";
    if (config.saveVideoRecording === true || config.saveAudioRecording === true || config.compressAfterDays != null)
      integer("compressAfterDays");
  }
  if (rule.type === "LATE_ENTRY") {
    if (!["GRACE_PERIOD", "ALLOW_UNTIL_CLOSE"].includes(String(config.mode))) errors.mode = "Select a valid late-entry mode.";
    if (config.mode === "GRACE_PERIOD" || config.graceMinutes != null) integer("graceMinutes");
    if (config.mode === "ALLOW_UNTIL_CLOSE" && config.graceMinutes != null) errors.graceMinutes = "Grace minutes must be empty for this mode.";
  }
  if (rule.type === "ENTRY_VERIFICATION" && !Object.prototype.hasOwnProperty.call(entryVerificationModes, config.mode as string)) {
    errors.mode = "Select how candidates are checked when they start.";
  }
  if (rule.type === "SCORE_AGGREGATION" && !Object.prototype.hasOwnProperty.call(scoreAggregationModes, config.mode as string)) {
    errors.mode = "Select how the score is taken when there are several attempts.";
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
  const configurable = rules.filter(isConfigurablePolicyRule);
  if (new Set(configurable.map((rule) => rule.type)).size !== configurable.length) return "Each rule type can only be selected once.";
  for (const rule of configurable) {
    const error = Object.values(policyRuleErrors(rule))[0];
    if (error) return policyRuleLabels[rule.type] + ": " + error;
  }
  if (allowsSeveralAttempts(rules) && !configurable.some((rule) => rule.type === "SCORE_AGGREGATION"))
    return "Score across attempts: choose how the score is taken when there are several attempts.";
  return null;
}
export function describePolicyRule(rule: PolicyRule): string {
  const config = rule.config;
  if (!Object.prototype.hasOwnProperty.call(policyRuleLabels, rule.type)) {
    return config == null ? "Enabled" : JSON.stringify(config);
  }
  if (rule.type === "IP_RESTRICTION")
    return "Interview IP checks apply; assessment IP checks are not enforced. Networks: " + (Array.isArray(config?.allowedNetworks) ? config.allowedNetworks.join(", ") : "");
  if (rule.type === "CANDIDATE_AGREEMENT")
    return "Interview candidates are asked to accept; assessment acceptance is not collected.\n" + (typeof config?.text === "string" ? config.text : "");
  if (rule.type === "ATTEMPT_LIMIT") return `${config?.maxAttempts} attempt(s)`;
  if (rule.type === "INTERVIEW_RECORDING") {
    const flags = `Video: ${config?.saveVideoRecording === true ? "on" : "off"}; audio: ${config?.saveAudioRecording === true ? "on" : "off"}`;
    const result = config?.resultPolicy;
    if (validResultPolicy(result, config?.allowCandidateReplay === true)) {
      return [flags, deliveries[result.delivery], result.approval === "AUTO" ? "Automatic approval" : "Manual approval",
        config?.allowCandidateReplay ? "Candidate replay for " + result.replayDays + " days" : "No candidate replay",
        "Retention " + result.retentionDays + " days", "Link " + result.linkDays + " days", result.visible.join(", ")].join(" · ");
    }
    return config?.saveVideoRecording === true || config?.saveAudioRecording === true
      ? `${flags}; lossless storage compression after ${config?.compressAfterDays} day(s)${config?.allowCandidateReplay ? " · Candidate replay for 7 days" : ""}` : flags;
  }
  if (rule.type === "LATE_ENTRY") return config?.mode === "GRACE_PERIOD" ? `Grace period: ${config.graceMinutes} minutes` : "Allowed until closing time";
  if (rule.type === "SCORE_AGGREGATION")
    return scoreAggregationModes[config?.mode as keyof typeof scoreAggregationModes] ?? String(config?.mode);
  if (rule.type === "ENTRY_VERIFICATION")
    return entryVerificationModes[config?.mode as keyof typeof entryVerificationModes] ?? String(config?.mode);
  if (rule.type === "SCORE_VISIBILITY" || rule.type === "ANSWER_VISIBILITY")
    return config?.mode === "MANUAL" ? "Not released (historical configuration)" : config?.mode === "AT_TIME" ? new Date(String(config.releaseAt)).toLocaleString("en-GB")
      : visibilityModes[config?.mode as keyof typeof visibilityModes] ?? String(config?.mode);
  return "Enabled";
}

export function isConfigurablePolicyRule(rule: PolicyRule): rule is ConfigurablePolicyRule {
  return Object.prototype.hasOwnProperty.call(policyRuleLabels, rule.type);
}

export function configurablePolicyRules(rules: PolicyRule[]): ConfigurablePolicyRule[] {
  return rules.filter(isConfigurablePolicyRule);
}
