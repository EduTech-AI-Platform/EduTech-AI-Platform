import type { ValidationRules } from "@/shared/validation/form-validation";
export const skillRules: ValidationRules = { code: { required: true, maxLength: 50 }, name: { required: true, maxLength: 100 }, categoryId: { required: true, integer: true, min: 1 } };
export const skillCategoryRules: ValidationRules = { name: { required: true, maxLength: 100 }, description: { maxLength: 500 } };
