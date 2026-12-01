import type { PasswordPolicyDTO } from "../types/password-policy";
import type { ValidationRules } from "@/shared/validation/form-validation";
export const passwordPolicyRules: ValidationRules = {
  name: { required: true }, minLength: { required: true, min: 1, max: 128, integer: true },
  maxLength: { required: true, min: 1, max: 256, integer: true, validate: (value, values) => Number(value) < Number(values.minLength) ? "Maximum length must be at least the minimum length." : undefined },
};
export const securityRules: ValidationRules = {
  rateLimitEnabled: { required: true }, rateLimitWindowSeconds: { required: true, min: 10, max: 3600, integer: true },
  rateLimitWarningThreshold: { required: true, min: 5, max: 10000, integer: true },
  rateLimitBlockThreshold: { required: true, min: 10, max: 20000, integer: true, validate: (value, values) => Number(value) <= Number(values.rateLimitWarningThreshold) ? "Block threshold must exceed the warning threshold." : undefined },
  rateLimitCooldownSeconds: { required: true, min: 10, max: 86400, integer: true }, rateLimitWarningCooldownSeconds: { required: true, min: 5, max: 3600, integer: true },
  maxFailedLoginAttempts: { required: true, min: 3, max: 20, integer: true }, lockoutDurationMinutes: { required: true, min: 1, max: 1440, integer: true },
};

export function passwordChangeRules(policy: PasswordPolicyDTO): ValidationRules {
  return { password: { required: true, minLength: policy.minLength, maxLength: policy.maxLength, validate: value => {
    const password = String(value ?? "");
    if (policy.requireUppercase && !/[A-Z]/.test(password)) return "Password requires an uppercase letter.";
    if (policy.requireLowercase && !/[a-z]/.test(password)) return "Password requires a lowercase letter.";
    if (policy.requireDigit && !/[0-9]/.test(password)) return "Password requires a digit.";
    if (policy.requireSpecialChar && !/[!@#$%^&*()_+\-=[\]{}|;:,.<>?]/.test(password)) return "Password requires a special character.";
    return undefined;
  } } };
}
