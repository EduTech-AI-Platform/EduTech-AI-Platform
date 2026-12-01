import type { RootState } from "@/shared/auth/store/store";
import { ADMIN_ROLE, normalizePermission, normalizeRole } from "@/shared/utils/rbac.utils";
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
  const effectivePermissions = useMemo(
    () => accessQuery.data?.permissionCodes ?? [],
    [accessQuery.data?.permissionCodes],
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

  const isAdmin = normalizeRole(activeRole) === ADMIN_ROLE;

  const hasPermission = (permission: string): boolean =>
    isDevAuthBypassEnabled || isAdmin || effectivePermissionSet.has(normalizePermission(permission));

  const hasAnyPermission = (requiredPermissions: string[]): boolean =>
    isAdmin || requiredPermissions.some(hasPermission);

  const hasAllPermissions = (requiredPermissions: string[]): boolean =>
    isAdmin || requiredPermissions.every(hasPermission);

  const canAccessResource = (resource: string, action: string): boolean =>
    isAdmin || hasPermission(`${resource.toUpperCase()}_${action.toUpperCase()}`);

  return {
    user,
    activeRole,
    viewRole,
    availableRoles,
    isPreviewMode,
    effectivePermissions,
    access: accessQuery.data,
    isAccessLoading: !isDevAuthBypassEnabled && accessQuery.isLoading,
    hasPermission,
    hasAnyPermission,
    hasAllPermissions,
    canAccessResource,
  };
};
