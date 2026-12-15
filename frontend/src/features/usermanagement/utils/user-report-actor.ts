import type { CurrentAccessDTO } from "@/shared/auth/types/access";

const sortedStrings = (values?: string[]) => [...new Set(values ?? [])].sort();

/** Stable query identity for report caches; ignores menu ordering and other presentation-only fields. */
export function getUserReportActorKey(email: string, access?: CurrentAccessDTO): string {
  const scopes = Object.entries(access?.permissionScopes ?? {})
    .sort(([left], [right]) => left.localeCompare(right))
    .map(([code, scope]) => [code, scope.global, [...new Set(scope.departmentIds ?? [])].sort((left, right) => left - right)]);
  const assignments = (access?.roleAssignments ?? [])
    .map(assignment => [assignment.roleCode, assignment.scopeType, assignment.departmentId ?? null])
    .sort((left, right) => JSON.stringify(left).localeCompare(JSON.stringify(right)));

  return JSON.stringify({
    email: email.trim().toLowerCase(),
    permissionCodes: sortedStrings(access?.permissionCodes),
    globalPermissionCodes: sortedStrings(access?.globalPermissionCodes),
    globalOnlyPermissionCodes: sortedStrings(access?.globalOnlyPermissionCodes),
    permissionScopes: scopes,
    roleAssignments: assignments,
    adminWorkspace: access?.adminWorkspace ?? null,
  });
}
