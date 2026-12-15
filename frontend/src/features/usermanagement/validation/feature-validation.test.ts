import { describe, expect, it } from "vitest";
import { validateForm } from "@/shared/validation/form-validation";
import { withUserManagementValidation } from "./schema-validation";
import { departmentRules, locationRules } from "./organization.validation";
import { validateAssignments } from "./rbac.validation";
import { rulesForUserType, traineeErrorTab } from "./user.validation";
import { passwordChangeRules, passwordPolicyRules, securityRules } from "./security.validation";

describe("User Management validation rules", () => {
  it("attaches rules by copying the feature schema, without changing shared fields", () => {
    const schema = { entityName: "user_level", idField: "id", fields: [{ name: "code", label: "Code", type: "text" as const }] };
    const configured = withUserManagementValidation(schema);
    expect(configured.fields[0].validation).toEqual({ required: true, maxLength: 50 });
    expect(schema.fields[0]).not.toHaveProperty("validation");
    expect(withUserManagementValidation({ ...schema, entityName: "book" }).fields[0].validation).toBeUndefined();
  });
  it("matches organization lengths and rejects blank code/name", () => {
    expect(validateForm({ code: " ", name: "Dept", description: "x".repeat(1001) }, departmentRules)).toMatchObject({ code: expect.any(Array), description: expect.any(Array) });
    expect(validateForm({ locationCode: "A".repeat(101), locationName: "Hanoi", address: "x".repeat(256) }, locationRules)).toHaveProperty("locationCode");
  });
  it("only validates the subprofiles selected by the user", () => {
    const values = { firstName: "Khoa", email: "khoa@example.com", dateOfBirth: "2000-01-01", roleIds: [2], userType: "STAFF", university: "x".repeat(256), experienceYears: -1 };
    expect(validateForm(values, rulesForUserType("STAFF"))).toEqual({});
    expect(validateForm(values, rulesForUserType("TRAINEE"))).toHaveProperty("university");
    expect(validateForm(values, rulesForUserType("INSTRUCTOR"))).toHaveProperty("experienceYears");
    expect(traineeErrorTab("gpa")).toBe("academic"); expect(traineeErrorTab("email")).toBe("personal");
  });
  it("requires valid assignment scope/department and allows intentionally clearing all roles", () => {
    expect(validateAssignments([], [1], [2], false)).toEqual({});
    expect(validateAssignments([{ roleId: 1, scopeType: "DEPARTMENT", departmentId: null }], [1], [2], false)).toHaveProperty("scope-0");
    expect(validateAssignments([{ roleId: 1, scopeType: "GLOBAL", departmentId: null }], [1], [2], false)).toEqual({});
    const row = { roleId: 1, scopeType: "DEPARTMENT" as const, departmentId: 2 };
    expect(validateAssignments([row], [1], [2], false)).toHaveProperty("scope-0");
    expect(validateAssignments([row], [1], [2], true)).toEqual({});
    expect(validateAssignments([row, row], [1], [2], false)).toHaveProperty("role-1");
  });
  it("rejects invalid policy bounds and security thresholds", () => {
    expect(validateForm({ name: " ", minLength: 129, maxLength: 257 }, passwordPolicyRules)).toHaveProperty("minLength");
    expect(validateForm({ rateLimitWarningThreshold: 100, rateLimitBlockThreshold: 90 }, securityRules)).toHaveProperty("rateLimitBlockThreshold");
  });
  it("uses the current password policy instead of a hardcoded minimum", () => {
    const policy = { name: "Policy", minLength: 4, maxLength: 20, requireUppercase: false, requireLowercase: false, requireDigit: false, requireSpecialChar: false };
    expect(validateForm({ password: "abcd" }, passwordChangeRules(policy))).toEqual({});
    expect(validateForm({ password: "abcd" }, passwordChangeRules({ ...policy, minLength: 8 }))).toHaveProperty("password");
    expect(validateForm({ password: "abcd" }, passwordChangeRules({ ...policy, requireSpecialChar: true }))).toHaveProperty("password");
  });
});
