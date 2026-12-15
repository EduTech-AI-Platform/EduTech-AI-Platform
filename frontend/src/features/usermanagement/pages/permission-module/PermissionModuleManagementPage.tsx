import { entityConfig } from "@/features/usermanagement/crud-configs/permission-module.config";
import { AutoCrudPage } from "@/shared/components/crud/AutoCrudPage";
import { useCurrentAccess } from "@/shared/hooks/useCurrentAccess";
import { isDevAuthBypassEnabled } from "@/shared/auth/dev-auth";
import { Navigate } from "react-router-dom";

export default function PermissionModuleManagementPage() {
  const access = useCurrentAccess();

  if (!isDevAuthBypassEnabled && access.isLoading) {
    return <div className="p-6 text-sm text-muted-foreground">Checking global access…</div>;
  }

  if (!isDevAuthBypassEnabled
      && !access.data?.globalPermissionCodes.includes("PERMISSION_MODULE_READ")) {
    return <Navigate to="/unauthorized" replace />;
  }

  return <AutoCrudPage entity={entityConfig} />;
}
