import type { ValidationRules } from "@/shared/validation/form-validation";
export const departmentRules: ValidationRules = {
  code: { required: true, maxLength: 100 }, name: { required: true, maxLength: 255 }, description: { maxLength: 1000 },
  locationId: { min: 1, integer: true }, parentDepartmentId: { min: 1, integer: true },
};
export const locationRules: ValidationRules = {
  locationCode: { required: true, maxLength: 100 }, locationName: { required: true, maxLength: 255 }, address: { maxLength: 255 },
};
export const levelRules: ValidationRules = {
  code: { required: true, maxLength: 50 }, name: { required: true, maxLength: 120 }, type: { required: true, maxLength: 50 }, description: { maxLength: 255 },
};
