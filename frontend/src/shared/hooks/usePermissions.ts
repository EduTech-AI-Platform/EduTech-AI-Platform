import type { RootState } from "@/shared/auth/store/store";
import { normalizePermission } from "@/shared/utils/rbac.utils";
import { useMemo } from "react";
import { useSelector } from "react-redux";
import { useRoleSwitch } from "@/shared/auth/context/RoleSwitchContext";
import { useCurrentAccess } from "@/shared/hooks/useCurrentAccess";
import { isDevAuthBypassEnabled } from "@/shared/auth/dev-auth";

export const usePermissions = () => {
  const { role, roles, email, firstName, lastName } = useSelector(
    (state: RootState) => state.auth,
  );
  const { activeRole, viewRole, availableRoles, isPreviewMode } = useRoleSwitch();
  const accessQuery = useCurrentAccess();
  const access = accessQuery.data;
  const globalPermissionSet = useMemo(
    () => new Set((access?.globalPermissionCodes ?? []).map(normalizePermission)),
    [access?.globalPermissionCodes],
  );
  const globalOnlyPermissionSet = useMemo(
    () => new Set((access?.globalOnlyPermissionCodes ?? []).map(normalizePermission)),
    [access?.globalOnlyPermissionCodes],
  );
  const effectivePermissions = useMemo(
    () => (access?.permissionCodes ?? []).filter((permission) => {
      const code = normalizePermission(permission);
      return !globalOnlyPermissionSet.has(code) || globalPermissionSet.has(code);
    }),
    [access?.permissionCodes, globalOnlyPermissionSet, globalPermissionSet],
  );
  const effectivePermissionSet = useMemo(
    () => new Set(effectivePermissions.map(normalizePermission)),
    [effectivePermissions],
  );

  const user = {
    email,
    role,
    roles,
    firstName,
    lastName,
    permissions: effectivePermissions,
    rolePermissions: {},
  };

  // Role preview changes presentation only. All permission checks use server access data.
  const hasPermission = (permission: string): boolean => {
    if (isDevAuthBypassEnabled) return true;
    const code = normalizePermission(permission);
    return effectivePermissionSet.has(code)
      && (!globalOnlyPermissionSet.has(code) || globalPermissionSet.has(code));
  };

  const hasAnyPermission = (requiredPermissions: string[]): boolean =>
    requiredPermissions.some(hasPermission);

  const hasAllPermissions = (requiredPermissions: string[]): boolean =>
    requiredPermissions.every(hasPermission);

  const canAccessResource = (resource: string, action: string): boolean =>
    hasPermission(resource.toUpperCase() + "_" + action.toUpperCase());

  const hasGlobalPermission = (permission: string): boolean =>
    isDevAuthBypassEnabled || globalPermissionSet.has(normalizePermission(permission));

  const canAccessDepartment = (permission: string, departmentId: number): boolean => {
    if (!hasPermission(permission)) return false;
    const scope = Object.entries(access?.permissionScopes ?? {})
      .find(([code]) => normalizePermission(code) === normalizePermission(permission))?.[1];
    return globalPermissionSet.has(normalizePermission(permission))
      || (scope?.departmentIds ?? []).includes(departmentId);
  };

  return {
    user,
    activeRole,
    viewRole,
    availableRoles,
    isPreviewMode,
    effectivePermissions,
    access,
    isAccessLoading: !isDevAuthBypassEnabled && accessQuery.isLoading,
    hasPermission,
    hasAnyPermission,
    hasAllPermissions,
    canAccessResource,
    hasGlobalPermission,
    canAccessDepartment,
    isAccessError: !isDevAuthBypassEnabled && accessQuery.isError,
    refetchAccess: accessQuery.refetch,
  };
};
