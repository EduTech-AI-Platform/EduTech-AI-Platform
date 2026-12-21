import type { EntitySchema } from "@/shared/types";
import type { ValidationRules } from "@/shared/validation/form-validation";
import { departmentRules, locationRules, levelRules } from "./organization.validation";
import { roleRules, permissionRules, menuRules, menuGroupRules } from "./rbac.validation";
import { skillRules, skillCategoryRules } from "./skill.validation";
import { userRules, traineeProfileRules, instructorProfileRules } from "./user.validation";
const rules: Record<string, ValidationRules> = {
  department: departmentRules, location: locationRules, user_level: levelRules, role: roleRules, permission: permissionRules, module: menuRules, "module-group": menuGroupRules,
  skill: skillRules, "skill-category": skillCategoryRules, user: userRules, trainee: { ...userRules, ...traineeProfileRules }, instructor: { ...userRules, ...instructorProfileRules },
};
export function withUserManagementValidation(schema: EntitySchema): EntitySchema {
  return { ...schema, fields: schema.fields.map(field => ({ ...field, validation: rules[schema.entityName]?.[field.name] ?? field.validation })) };
}
