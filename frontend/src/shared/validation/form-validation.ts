import axios from "axios";

export type FieldErrors = Record<string, string[]>;
export interface FieldValidation {
  required?: boolean;
  maxLength?: number;
  minLength?: number;
  email?: boolean;
  min?: number;
  max?: number;
  integer?: boolean;
  minItems?: number;
  allowedValues?: readonly (string | number)[];
  validate?: (value: unknown, values: Readonly<Record<string, unknown>>) => string | undefined;
}
export type ValidationRules = Record<string, FieldValidation>;

export function fieldLabel(name: string): string {
  const label = name.replace(/([a-z0-9])([A-Z])/g, "$1 $2").replace(/[_-]/g, " ").trim();
  return label.charAt(0).toUpperCase() + label.slice(1);
}

/** Pure validation: never trims, coerces or otherwise rewrites the outgoing payload. */
export function validateForm(values: Readonly<Record<string, unknown>>, rules: ValidationRules, labels: Record<string, string> = {}): FieldErrors {
  const errors: FieldErrors = {};
  for (const [name, rule] of Object.entries(rules)) {
    const value = values[name];
    const label = labels[name] ?? fieldLabel(name);
    const text = typeof value === "string" ? value : undefined;
    const empty = value == null || (text !== undefined && !text.trim()) || (Array.isArray(value) && !value.length);
    let message: string | undefined;
    if (rule.required && empty) message = `${label} is required.`;
    else if (!empty) {
      if (text !== undefined && rule.maxLength !== undefined && text.length > rule.maxLength) message = `${label} must not exceed ${rule.maxLength} characters.`;
      else if (text !== undefined && rule.minLength !== undefined && text.trim().length < rule.minLength) message = `${label} must be at least ${rule.minLength} characters.`;
      else if (rule.email && (text === undefined || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(text.trim()))) message = `${label} must be a valid email.`;
      else if (rule.min !== undefined || rule.max !== undefined || rule.integer) {
        const number = typeof value === "number" || typeof value === "string" ? Number(value) : NaN;
        if (!Number.isFinite(number)) message = `${label} must be a valid number.`;
        else if (rule.integer && !Number.isInteger(number)) message = `${label} must be a whole number.`;
        else if (rule.min !== undefined && number < rule.min) message = `${label} must be at least ${rule.min}.`;
        else if (rule.max !== undefined && number > rule.max) message = `${label} must not exceed ${rule.max}.`;
      }
      if (!message && rule.minItems !== undefined && (!Array.isArray(value) || value.length < rule.minItems)) message = `${label} requires at least ${rule.minItems} item(s).`;
      if (!message && rule.allowedValues && !rule.allowedValues.some(option => String(option) === String(value))) message = `${label} contains an invalid option.`;
    }
    if (!message && rule.validate) message = rule.validate(value, values);
    if (message) errors[name] = [message];
  }
  return errors;
}

/** Only accept field-message maps from validation responses, never arbitrary API data. */
export function getServerFieldErrors(error: unknown): FieldErrors {
  if (!axios.isAxiosError(error) || ![400, 422].includes(error.response?.status ?? 0)) return {};
  const body: unknown = error.response?.data;
  if (!body || typeof body !== "object") return {};
  const record = body as Record<string, unknown>;
  const source = record.errors ?? record.data;
  if (!source || typeof source !== "object" || Array.isArray(source)) return {};
  const result: FieldErrors = {};
  for (const [field, value] of Object.entries(source)) {
    const messages = (Array.isArray(value) ? value : [value]).filter((message): message is string => typeof message === "string" && !!message.trim());
    if (messages.length) result[field] = messages;
  }
  return result;
}

export function focusFirstError(root: HTMLElement | null, errors: FieldErrors) {
  if (!root) return;
  const names = Object.keys(errors);
  const controls = Array.from(root.querySelectorAll<HTMLElement>("[name], [data-field-name]"));
  const target = names.flatMap(name => controls.filter(control => control.getAttribute("name") === name || control.dataset.fieldName === name))
    .find(control => !control.hasAttribute("disabled") && control.getAttribute("type") !== "hidden");
  const element = target ?? root.querySelector<HTMLElement>("[data-form-error-summary]");
  element?.focus();
  element?.scrollIntoView?.({ block: "nearest" });
}
