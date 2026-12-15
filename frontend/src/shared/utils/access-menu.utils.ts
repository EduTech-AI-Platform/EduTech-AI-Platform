import type { AccessMenuGroupDTO } from "@/shared/types/menu/access-menu";

/**
 * Client-side filtering is only for navigation UX. The backend remains the
 * authority for both menu contents and API access.
 */
export function filterAccessibleMenuGroups(
  groups: AccessMenuGroupDTO[],
  permissionCodes: string[],
  registeredPaths?: ReadonlySet<string>,
  canAccessPermission?: (permissionCode: string) => boolean,
): AccessMenuGroupDTO[] {
  const permissions = new Set(permissionCodes.map((code) => code.trim().toUpperCase()));

  return groups
    .map((group) => ({
      ...group,
      modules: group.modules.filter((module) => {
        if (registeredPaths && !registeredPaths.has(module.url)) return false;
        const requiredCode = module.requiredPermissionCode?.trim().toUpperCase();
        if (!requiredCode) return true;
        return canAccessPermission
          ? canAccessPermission(requiredCode)
          : permissions.has(requiredCode);
      }),
    }))
    .filter((group) => group.modules.length > 0);
}
