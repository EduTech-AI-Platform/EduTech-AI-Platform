import { currentAccessApi } from "@/shared/auth/api/access.api";
import type { CopilotExecuteContext } from "@/shared/components/copilot/copilot.types";
import { validateForm, type ValidationRules } from "@/shared/validation/form-validation";
import {
  departmentApi, levelApi, locationApi, skillApi, skillCategoryApi, userApi,
} from "@/features/usermanagement/api";
import { findMatchingRoleId, type RoleSummary } from "../pages/user/user-type-role.utils";
import type { UserDTO, UserType } from "../types";
import { departmentRules, levelRules, locationRules } from "../validation/organization.validation";
import { skillCategoryRules, skillRules } from "../validation/skill.validation";
import { rulesForUserType } from "../validation/user.validation";

type Fields = Record<string, unknown>;

function assertActive(context: CopilotExecuteContext) {
  if (!context.isActive()) throw new Error("This request is no longer active.");
}

function check(fields: Fields, rules: ValidationRules) {
  const firstError = Object.values(validateForm(fields, rules))[0];
  if (firstError) throw new Error(firstError[0]);
}

function text(value: unknown) {
  if (value == null) return "";
  if (typeof value !== "string") throw new Error("Check the text fields in the form.");
  return value.trim();
}

function id(value: unknown, label: string): number {
  const number = typeof value === "string" && /^\d+$/.test(value.trim()) ? Number(value) : value;
  if (typeof number !== "number" || !Number.isSafeInteger(number) || number < 1) {
    throw new Error(`Select a valid ${label} in the form.`);
  }
  return number;
}

function ids(value: unknown, label: string): number[] {
  if (value == null) return [];
  if (!Array.isArray(value)) throw new Error(`Check the selected ${label} in the form.`);
  return value.map(item => id(item, label));
}

function active(value: unknown, defaultValue: boolean) {
  if (value == null) return defaultValue;
  if (typeof value !== "boolean") throw new Error("Select a valid status in the form.");
  return value;
}

function optionalNumber(value: unknown) {
  if (typeof value === "number") return value;
  const input = text(value);
  return input ? Number(input) : undefined;
}

// The department tree uses DEPARTMENT_READ, which can be broader than the create permission.
async function assignedDepartments(permission: "USER_CREATE" | "DEPARTMENT_CREATE") {
  try {
    const departments = await currentAccessApi.getDepartments(permission);
    return departments.map(department => id(department.id, "department"));
  } catch {
    throw new Error("Could not load assigned departments.");
  }
}

async function resolveRoles(userType: UserType, requested: number[] | undefined) {
  // The creation endpoint returns all active assignable roles without requiring ROLE_READ.
  let roles: RoleSummary[];
  try {
    roles = await userApi.getAssignableRoles();
  } catch {
    throw new Error("Could not load assignable roles.");
  }
  if (requested === undefined) {
    const match = findMatchingRoleId(userType, roles);
    if (match != null) return [id(match, "role")];
  } else if (requested.length && requested.every(roleId => roles.some(role => String(role.id) === String(roleId)))) {
    return requested;
  }
  throw new Error("Select an available role in the user form.");
}

function profile(userType: UserType, fields: Fields): UserDTO {
  if (userType === "TRAINEE") {
    const academicStatus = text(fields.academicStatus) || "STUDYING";
    if (academicStatus !== "STUDYING" && academicStatus !== "RESERVED" &&
        academicStatus !== "DROPPED_OUT" && academicStatus !== "GRADUATED") {
      throw new Error("Select a valid academic status in the user form.");
    }
    return {
      university: text(fields.university) || undefined,
      major: text(fields.major) || undefined,
      classIds: undefined, // Class selection is only available in the manual form.
      gpa: optionalNumber(fields.gpa),
      academicStatus,
      enrollmentDate: text(fields.enrollmentDate) || undefined,
      graduationDate: text(fields.graduationDate) || undefined,
      personalEmail: text(fields.personalEmail) || undefined,
      gitlabUsername: text(fields.gitlabUsername) || undefined,
    };
  }
  if (userType === "INSTRUCTOR") {
    return {
      specialization: text(fields.specialization) || undefined,
      degree: text(fields.degree) || undefined,
      experienceYears: optionalNumber(fields.experienceYears),
      contractType: text(fields.contractType) || undefined,
      bio: text(fields.bio) || undefined,
    };
  }
  return {};
}

export async function createUser(fields: Fields, context: CopilotExecuteContext) {
  const global = context.hasGlobalPermission("USER_CREATE");
  if (global && !context.hasGlobalPermission("USER_ASSIGN_ROLE")) {
    throw new Error("You do not have permission to assign roles.");
  }
  const userType = fields.userType;
  if (userType !== "TRAINEE" && userType !== "INSTRUCTOR" && userType !== "STAFF") {
    throw new Error("Select a valid user type in the user form.");
  }

  const account = text(fields.account);
  const user = {
    email: text(fields.email),
    firstName: text(fields.firstName),
    lastName: text(fields.lastName),
    dateOfBirth: text(fields.dateOfBirth),
    ...(account ? { account } : {}),
    userType,
    levelIds: ids(fields.levelIds, "level"),
    nationalId: text(fields.nationalId) || undefined,
    ...profile(userType, fields),
  } satisfies UserDTO;
  const requestedRoles = fields.roleIds === undefined ? undefined : ids(fields.roleIds, "role");
  const autoDepartment = fields.departmentIds === undefined;
  let departmentIds = ids(fields.departmentIds, "department");
  const roleIds = await resolveRoles(userType, requestedRoles);
  assertActive(context);
  check({ ...user, roleIds }, rulesForUserType(userType));
  if (!global) {
    const allowed = await assignedDepartments("USER_CREATE");
    if (autoDepartment && allowed.length === 1) departmentIds = allowed;
    if (!departmentIds.length || departmentIds.some(department => !allowed.includes(department))) {
      throw new Error("Select a department in your assigned scope in the user form.");
    }
  }
  assertActive(context);
  await userApi.create({ ...user, roleIds, departmentIds });
}

export async function createSkill(fields: Fields, context: CopilotExecuteContext) {
  const skill = {
    code: text(fields.code),
    name: text(fields.name),
    categoryId: id(fields.categoryId, "category"),
    isActive: false,
  };
  check(skill, skillRules);
  assertActive(context);
  await skillApi.create(skill);
}

export async function createUserLevel(fields: Fields, context: CopilotExecuteContext) {
  const level = {
    code: text(fields.code),
    name: text(fields.name),
    type: text(fields.type),
    description: text(fields.description),
    isActive: active(fields.isActive, false),
  };
  check(level, levelRules);
  assertActive(context);
  await levelApi.create(level);
}

export async function createSkillCategory(fields: Fields, context: CopilotExecuteContext) {
  const category = { name: text(fields.name), description: text(fields.description), isActive: true };
  check(category, skillCategoryRules);
  assertActive(context);
  await skillCategoryApi.create(category);
}

export async function createLocation(fields: Fields, context: CopilotExecuteContext) {
  const location = {
    locationCode: text(fields.locationCode),
    locationName: text(fields.locationName),
    address: text(fields.address),
    isActive: true,
  };
  check(location, locationRules);
  assertActive(context);
  await locationApi.create(location);
}

export async function createDepartment(fields: Fields, context: CopilotExecuteContext) {
  const parentDepartmentId = fields.parentDepartmentId == null ? null : id(fields.parentDepartmentId, "parent department");
  const department = {
    code: text(fields.code),
    name: text(fields.name),
    description: text(fields.description),
    locationId: id(fields.locationId, "location"),
    parentDepartmentId,
    isActive: active(fields.isActive, true),
  };
  check(department, departmentRules);
  if (!context.hasGlobalPermission("DEPARTMENT_CREATE")) {
    if (parentDepartmentId == null || !(await assignedDepartments("DEPARTMENT_CREATE")).includes(parentDepartmentId)) {
      throw new Error("Select a parent department in your assigned scope.");
    }
  }
  assertActive(context);
  await departmentApi.create(department);
}
