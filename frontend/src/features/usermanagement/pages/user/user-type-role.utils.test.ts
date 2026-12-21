import { describe, expect, it } from "vitest";
import type { UserType } from "@/features/usermanagement/types";
import {
  findMatchingRoleId,
  getUserTypeRoleMismatchWarning,
  resolveNextRoleIdsOnUserTypeChange,
  type RoleSummary,
} from "./user-type-role.utils";

const roles: RoleSummary[] = [
  { id: 11, name: "Trainee" },
  { id: 12, name: "INSTRUCTOR" },
  { id: 13, name: "Trainer" },
];

describe("user-type-role utilities", () => {
  it.each([
    ["TRAINEE", 11],
    ["INSTRUCTOR", 12],
  ] as const)("finds the matching %s role case-insensitively", (userType, expectedId) => {
    expect(findMatchingRoleId(userType, roles)).toBe(expectedId);
  });

  it("returns null when a role is missing or the user type is Staff", () => {
    expect(findMatchingRoleId("STAFF", roles)).toBeNull();
    expect(findMatchingRoleId("TRAINEE", [{ id: 1, name: "Student" }])).toBeNull();
  });

  it("auto-selects the matching role when no role has been selected yet", () => {
    expect(resolveNextRoleIdsOnUserTypeChange({
      nextType: "TRAINEE",
      currentRoleIds: [],
      autoSelectedRoleId: null,
      roles,
    })).toEqual({ roleIds: [11], autoSelectedRoleId: 11 });
  });

  it("swaps an automatically selected portal role when user type changes", () => {
    expect(resolveNextRoleIdsOnUserTypeChange({
      nextType: "INSTRUCTOR",
      currentRoleIds: [11],
      autoSelectedRoleId: 11,
      roles,
    })).toEqual({ roleIds: [12], autoSelectedRoleId: 12 });
  });

  it("clears an automatically selected portal role when switching to Staff", () => {
    expect(resolveNextRoleIdsOnUserTypeChange({
      nextType: "STAFF",
      currentRoleIds: [11],
      autoSelectedRoleId: 11,
      roles,
    })).toEqual({ roleIds: [], autoSelectedRoleId: null });
  });

  it("preserves manual role choices when user type changes", () => {
    expect(resolveNextRoleIdsOnUserTypeChange({
      nextType: "TRAINEE",
      currentRoleIds: [13],
      autoSelectedRoleId: null,
      roles,
    })).toEqual({ roleIds: [13], autoSelectedRoleId: null });
  });

  it("does not warn when no roles are selected or the matching portal role is selected", () => {
    expect(getUserTypeRoleMismatchWarning("TRAINEE", [], roles)).toBeNull();
    expect(getUserTypeRoleMismatchWarning("TRAINEE", [11, 13], roles)).toBeNull();
  });

  it.each([
    ["TRAINEE", [12], "Trainee"],
    ["INSTRUCTOR", [11], "Instructor"],
  ] as const)("warns when %s is missing its matching role", (userType, selectedRoleIds, label) => {
    const warning = getUserTypeRoleMismatchWarning(userType as UserType, selectedRoleIds, roles);
    expect(warning).toContain(label);
  });

  it("suggests changing a Staff account whose only role is a portal role", () => {
    expect(getUserTypeRoleMismatchWarning("STAFF", [11], roles)).toContain("Trainee");
    expect(getUserTypeRoleMismatchWarning("STAFF", [12], roles)).toContain("Instructor");
  });

  it("does not warn about a custom role when no matching portal role exists", () => {
    expect(getUserTypeRoleMismatchWarning("TRAINEE", [13], [{ id: 13, name: "Trainer" }])).toBeNull();
    expect(getUserTypeRoleMismatchWarning("STAFF", [13], [{ id: 13, name: "Trainer" }])).toBeNull();
  });
});
