import type { BaseDTO, BaseFilter } from "@/shared/types";

export interface PasswordPolicyDTO extends BaseDTO {
  name: string;
  minLength: number;
  maxLength: number;
  requireUppercase: boolean;
  requireLowercase: boolean;
  requireDigit: boolean;
  requireSpecialChar: boolean;
}

export interface PasswordPolicyFilter extends BaseFilter {
  name?: string;
}
