import type { UserType } from "@/features/usermanagement/types";

export type RoleSummary = {
  id?: string | number;
  name?: string;
  description?: string;
};

export const USER_TYPE_INFO: Record<UserType, {
  label: string;
  description: string;
  staffProfileNote: string;
}> = {
  STAFF: {
    label: "Staff",
    description: "For employees and other operational accounts.",
    staffProfileNote: "Staff accounts use Basic Information only — no additional academic or teaching profile fields are required.",
  },
  TRAINEE: {
    label: "Trainee",
    description: "Stores academic and training profile details.",
    staffProfileNote: "Staff accounts use Basic Information only — no additional academic or teaching profile fields are required.",
  },
  INSTRUCTOR: {
    label: "Instructor",
    description: "Stores teaching and instructor profile details.",
    staffProfileNote: "Staff accounts use Basic Information only — no additional academic or teaching profile fields are required.",
  },
};

export function findMatchingRoleId(userType: UserType, roles: readonly RoleSummary[]): string | number | null {
  if (userType === "STAFF") return null;
  const matchingRole = roles.find((role) => role.name?.trim().toUpperCase() === userType);
  return matchingRole?.id ?? null;
}

export function resolveNextRoleIdsOnUserTypeChange({
  nextType,
  currentRoleIds,
  autoSelectedRoleId,
  roles,
}: {
  nextType: UserType;
  currentRoleIds: Array<string | number>;
  autoSelectedRoleId: string | number | null;
  roles: readonly RoleSummary[];
}): { roleIds: Array<string | number>; autoSelectedRoleId: string | number | null } {
  const onlyAutoSelectedRole = autoSelectedRoleId !== null
    && currentRoleIds.length === 1
    && String(currentRoleIds[0]) === String(autoSelectedRoleId);

  if (currentRoleIds.length === 0 || onlyAutoSelectedRole) {
    const matchingRoleId = findMatchingRoleId(nextType, roles);
    return {
      roleIds: matchingRoleId === null ? [] : [matchingRoleId],
      autoSelectedRoleId: matchingRoleId,
    };
  }

  return { roleIds: currentRoleIds, autoSelectedRoleId: null };
}

export function getUserTypeRoleMismatchWarning(
  userType: UserType,
  selectedRoleIds: Array<string | number>,
  roles: readonly RoleSummary[],
): string | null {
  if (selectedRoleIds.length === 0) return null;

  const selected = new Set(selectedRoleIds.map(String));
  const traineeRoleId = findMatchingRoleId("TRAINEE", roles);
  const instructorRoleId = findMatchingRoleId("INSTRUCTOR", roles);

  if (userType === "TRAINEE" && traineeRoleId !== null && !selected.has(String(traineeRoleId))) {
    return "Trainee is selected as the account type, but the Trainee system role is not selected. Consider assigning it to align the account type with system access.";
  }

  if (userType === "INSTRUCTOR" && instructorRoleId !== null && !selected.has(String(instructorRoleId))) {
    return "Instructor is selected as the account type, but the Instructor system role is not selected. Consider assigning it to align the account type with system access.";
  }

  if (userType === "STAFF" && selectedRoleIds.length === 1) {
    if (traineeRoleId !== null && selected.has(String(traineeRoleId))) {
      return "This Staff account only has the Trainee role. Consider changing the account type or selecting roles that match the account's responsibilities.";
    }
    if (instructorRoleId !== null && selected.has(String(instructorRoleId))) {
      return "This Staff account only has the Instructor role. Consider changing the account type or selecting roles that match the account's responsibilities.";
    }
  }

  return null;
}
