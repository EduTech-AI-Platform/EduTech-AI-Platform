import type { ValidationRules } from "@/shared/validation/form-validation";
import type { RoleAssignmentRequest } from "../types";
export const roleRules: ValidationRules = { name: { required: true, maxLength: 100 }, description: { maxLength: 255 } };
export const permissionRules: ValidationRules = {
  name: { required: true, maxLength: 100 }, description: { maxLength: 255 }, moduleCode: { maxLength: 100 },
};
export const menuRules: ValidationRules = { title: { required: true, maxLength: 100 }, moduleGroupId: { required: true, min: 1, integer: true }, url: { maxLength: 500 }, icon: { maxLength: 50 }, description: { maxLength: 500 }, displayOrder: { integer: true } };
export const menuGroupRules: ValidationRules = { name: { required: true, maxLength: 100 }, description: { maxLength: 500 }, displayOrder: { integer: true } };
export function validateAssignments(rows: RoleAssignmentRequest[], roles: readonly number[], departments: readonly number[], canGrantGlobally: boolean): Record<string, string[]> {
  const errors: Record<string, string[]> = {};
  const seen = new Set<string>();
  rows.forEach((row, index) => {
    if (!roles.includes(row.roleId)) errors[`role-${index}`] = ["Select an available role."];
    if (row.scopeType !== "GLOBAL" && row.scopeType !== "DEPARTMENT") errors[`scope-${index}`] = ["Select a valid scope."];
    else if (row.scopeType === "DEPARTMENT" && !canGrantGlobally) errors[`scope-${index}`] = ["Department-scoped assignments are available to global administrators only."];
    else if (row.scopeType === "GLOBAL" && row.departmentId != null) errors[`department-${index}`] = ["Global role assignments cannot specify a department."];
    if (row.scopeType === "DEPARTMENT" && (!row.departmentId || !departments.includes(row.departmentId))) errors[`department-${index}`] = ["Select an available department."];
    const key = `${row.roleId}:${row.scopeType}:${row.scopeType === "GLOBAL" ? "" : row.departmentId}`;
    if (seen.has(key)) errors[`role-${index}`] = ["This role and scope are already assigned."];
    seen.add(key);
  });
  return errors;
}
