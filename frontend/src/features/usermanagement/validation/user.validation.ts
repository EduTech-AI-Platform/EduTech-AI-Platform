import type { ValidationRules } from "@/shared/validation/form-validation";
export const userRules: ValidationRules = {
  firstName: { required: true, maxLength: 100 }, lastName: { maxLength: 100 }, email: { required: true, email: true, maxLength: 254 }, dateOfBirth: { required: true }, account: { maxLength: 100 },
  nationalId: { maxLength: 50 }, roleIds: { required: true, minItems: 1 }, userType: { required: true, allowedValues: ["STAFF", "TRAINEE", "INSTRUCTOR"] },
};
export const traineeProfileRules: ValidationRules = {
  university: { maxLength: 255 }, major: { maxLength: 100 }, faculty: { maxLength: 255 }, gpa: { min: 0, max: 4 },
  graduationDate: { maxLength: 50 }, personalEmail: { email: true, maxLength: 150 }, gitlabUsername: { maxLength: 100 },
  academicStatus: { allowedValues: ["STUDYING", "RESERVED", "DROPPED_OUT", "GRADUATED"] },
};
export const instructorProfileRules: ValidationRules = { specialization: { maxLength: 255 }, degree: { maxLength: 100 }, experienceYears: { integer: true, min: 0 }, contractType: { maxLength: 50 }, bio: { maxLength: 2000 } };
export function rulesForUserType(type: string): ValidationRules {
  return { ...userRules, ...(type === "TRAINEE" ? traineeProfileRules : {}), ...(type === "INSTRUCTOR" ? instructorProfileRules : {}) };
}
export function rulesForUserTypes(types: readonly string[]): ValidationRules {
  return { ...userRules, ...(types.includes("TRAINEE") ? traineeProfileRules : {}), ...(types.includes("INSTRUCTOR") ? instructorProfileRules : {}) };
}
export const traineeFormRules: ValidationRules = {
  fullName: { required: true }, email: { required: true, email: true, maxLength: 254 },
  personalEmail: { email: true, maxLength: 150 }, gpa: { min: 0, max: 4 }, graduationDate: { maxLength: 50 },
  phone: { maxLength: 20 }, nationalId: { maxLength: 50 }, account: { maxLength: 100 }, address: { maxLength: 255 },
  university: { maxLength: 255 }, faculty: { maxLength: 255 }, major: { maxLength: 100 }, gitlabUsername: { maxLength: 100 },
};

export function traineeErrorTab(field: string | undefined): string {
  if (field && ["university", "faculty", "major", "gpa", "graduationDate"].includes(field)) return "academic";
  return "personal";
}
