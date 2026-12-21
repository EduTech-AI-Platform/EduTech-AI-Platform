import { Navigate } from "react-router-dom";
import { usePermissions } from "@/shared/hooks/usePermissions";

export function StudentAreaRedirect() {
  const { hasPermission } = usePermissions();
  const target = hasPermission("ENROLLMENT_READ") ? "/enrollments"
    : hasPermission("SCHEDULE_READ_SELF") ? "/my-calendar" : "/unauthorized";
  return <Navigate to={target} replace />;
}
