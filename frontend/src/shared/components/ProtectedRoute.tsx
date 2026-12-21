import React from "react";
import { Navigate } from "react-router-dom";
import { useSelector } from "react-redux";
import type { RootState } from "@/shared/auth/store/store";
import { usePermissions } from "@/shared/hooks/usePermissions";
import { isDevAuthBypassEnabled } from "@/shared/auth/dev-auth";

interface ProtectedRouteProps {
  children: React.ReactNode;
  requiredPermission?: string;
  requiredPermissions?: string[];
  requireAll?: boolean;
}

export const ProtectedRoute: React.FC<ProtectedRouteProps> = ({
  children,
  requiredPermission,
  requiredPermissions,
  requireAll = false,
}) => {
  const { isAuthenticated } = useSelector((state: RootState) => state.auth);
  const { hasPermission, hasAnyPermission, hasAllPermissions, isAccessLoading } = usePermissions();

  if (!isAuthenticated && !isDevAuthBypassEnabled) {
    return <Navigate to="/login" replace />;
  }

  if (isDevAuthBypassEnabled) {
    return <>{children}</>;
  }

  if (isAccessLoading) {
    return <div className="flex min-h-screen items-center justify-center text-sm text-muted-foreground">Loading access…</div>;
  }

  if (requiredPermission && !hasPermission(requiredPermission)) {
    return <Navigate to="/unauthorized" replace />;
  }

  if (requiredPermissions?.length) {
    const hasAccess = requireAll
      ? hasAllPermissions(requiredPermissions)
      : hasAnyPermission(requiredPermissions);
    if (!hasAccess) {
      return <Navigate to="/unauthorized" replace />;
    }
  }

  return <>{children}</>;
};
