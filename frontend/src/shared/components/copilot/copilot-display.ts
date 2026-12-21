import { COPILOT_ACTIONS } from "./copilot-actions";
import type { CopilotActionDefinition, CopilotPlanResponse } from "./copilot.types";

const defaultFieldLabels: Readonly<Record<string, string>> = {
  categoryId: "Category",
  departmentIds: "Departments",
  levelIds: "Levels",
  locationId: "Location",
  nationalId: "National ID",
  roleIds: "Roles",
  targetRoute: "Page",
};

function sentenceCase(value: string): string {
  const words = value
    .replace(/([A-Z])([A-Z][a-z])/g, "$1 $2")
    .replace(/([a-z0-9])([A-Z])/g, "$1 $2")
    .replace(/[_-]+/g, " ")
    .trim()
    .toLowerCase();
  return words.charAt(0).toUpperCase() + words.slice(1);
}

export function getFieldLabel(action: CopilotActionDefinition | undefined, key: string): string {
  const labels = action?.fieldLabels;
  if (labels && Object.hasOwn(labels, key)) return labels[key];
  if (Object.hasOwn(defaultFieldLabels, key)) return defaultFieldLabels[key];
  return sentenceCase(key.replace(/(?:Id|ID)s?$/, ""));
}

// Keep standalone words like "name" readable. Compound keys and action IDs are internal even in prose.
const fieldKeys = COPILOT_ACTIONS.flatMap(({ fieldLabels }) => Object.keys(fieldLabels ?? {}));
const internalKeys = new Set([
  "actionId", "openMode", "targetRoute", "assistantMessage", "missingFields", "currentRoute", "allowedActionIds",
  ...COPILOT_ACTIONS.map(({ id }) => id),
  ...fieldKeys.filter((key) => /[A-Z_]/.test(key)),
]);
const assignments = new Set([...fieldKeys, "id", "ids", "status", "fields", "warnings"]);

// Match fragments anywhere, including arrays cut off at a field limit. A bracketed year can also be an ID list.
const structuredText = /\{|\[\s*(?:\[|\]|"|-?\d|true\b|false\b|null\b)/;
const relativePath = /(?:^|[^\p{L}\p{N}/])\/[a-z_]/iu;
const routeSegment = /\/(?:users|skills|roles|user-levels|skill-categories|location-department|dashboard|department-dashboard|courses)(?![\w-])/i;
const internalDetail = /\b(?:ids?\s*[:=#]?\s*\d+|(?:department|role|level|category|location|user|skill|course|topic|exam|question|record|entity)s?\s*#\s*\d+|internal catalog failure|dropped unknown catalog value|un(?:verified|scoped) \w+ (?:was|were) dropped)\b/i;

function containsInternalDetails(value: string): boolean {
  if (structuredText.test(value) || relativePath.test(value) || routeSegment.test(value) || internalDetail.test(value)) {
    return true;
  }
  for (const [, queryPrefix, key, assignment] of value.matchAll(/([?&]?)\b(\w+)\b(\s*=)?/g)) {
    if (internalKeys.has(key) || /\w(?:Id|ID|_id)s?$/.test(key)) return true;
    if (!queryPrefix && assignment && assignments.has(key)) return true;
  }
  return false;
}

export function formatAssistantReply(plan: CopilotPlanResponse, userTurn: string): string {
  if (plan.assistantMessage.trim() && !containsInternalDetails(plan.assistantMessage)) return plan.assistantMessage;
  const vietnamese = /[àáãèéìíòóõùúýăâđêôơưĩũạ-ỹ]|\b(?:tao|tim|nguoi|ky nang)\b/i.test(userTurn.normalize());
  if (plan.status === "READY") return vietnamese ? "Vui lòng kiểm tra đề xuất." : "Please review the proposed action.";
  return vietnamese ? "Vui lòng cung cấp thêm thông tin." : "Please provide more details.";
}

export function formatFieldValue(key: string, value: unknown): string {
  if (value == null) return "—";
  if (Array.isArray(value)) return `${value.length} selected`;
  if (key !== "nationalId" && /(?:^id$|(?:Id|ID)s?$|_ids?$)/.test(key)) return "Selected";
  if (typeof value === "boolean") return value ? "Active" : "Inactive";
  if (typeof value === "number") return String(value);
  if (typeof value !== "string") return "Provided";
  if (containsInternalDetails(value)) return "Provided";
  if (/(?:^type$|^status$|Type$|Status$)/.test(key) && /^[A-Z]+(?:_[A-Z]+)*$/.test(value)) {
    return sentenceCase(value);
  }
  return value;
}
