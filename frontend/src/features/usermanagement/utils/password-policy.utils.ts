import type { PasswordPolicyDTO } from "../types/password-policy";

export interface PasswordRequirementResult {
  id: string;
  label: string;
  met: boolean;
}

export function evaluatePassword(password: string, policy?: PasswordPolicyDTO | null): PasswordRequirementResult[] {
  if (!policy) return [];
  const results: PasswordRequirementResult[] = [];

  const min = policy.minLength ?? 8;
  results.push({
    id: "min-length",
    label: `At least ${min} characters`,
    met: password.length >= min,
  });

  if (policy.maxLength) {
    results.push({
      id: "max-length",
      label: `At most ${policy.maxLength} characters`,
      met: password.length <= policy.maxLength,
    });
  }

  if (policy.requireUppercase) {
    results.push({
      id: "uppercase",
      label: "At least one uppercase letter (A-Z)",
      met: /[A-Z]/.test(password),
    });
  }

  if (policy.requireLowercase) {
    results.push({
      id: "lowercase",
      label: "At least one lowercase letter (a-z)",
      met: /[a-z]/.test(password),
    });
  }

  if (policy.requireDigit) {
    results.push({
      id: "digit",
      label: "At least one number (0-9)",
      met: /[0-9]/.test(password),
    });
  }

  if (policy.requireSpecialChar) {
    results.push({
      id: "special",
      label: "At least one special character (!@#$%^&*...)",
      met: /[!@#$%^&*()_+\-=\[\]{}|;:,.<>?]/.test(password),
    });
  }

  return results;
}
