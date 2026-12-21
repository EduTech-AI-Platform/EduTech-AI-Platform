import { useQuery } from "@tanstack/react-query";
import { currentAccessApi } from "@/shared/auth/api/access.api";
import { usePermissions } from "@/shared/hooks/usePermissions";
import { departmentApi } from "@/features/usermanagement/api/department.api";
import type { DepartmentTreeDTO } from "@/features/usermanagement/types";

function flattenDepartments(nodes: DepartmentTreeDTO[]): { id: number; name: string }[] {
  return nodes.flatMap(({ id, name, children }) => [
    { id, name },
    ...flattenDepartments(children),
  ]);
}

export function useAssessmentDepartments(permission = "ASSESSMENT_CREATE", source: "access" | "tree" = "access") {
  const { user, access, hasPermission, canAccessDepartment, isAccessLoading, isAccessError, refetchAccess } = usePermissions();
  const canSaveInformation = hasPermission(permission);
  const scope = access?.permissionScopes?.[permission];
  const scopedInterview = source === "tree" && (permission === "INTERVIEW_READ" || permission === "INTERVIEW_CREATE")
    && scope && !scope.global && !access?.globalPermissionCodes?.includes(permission);
  const scopedOptions = scopedInterview ? scope.departmentIds.map(id => ({
    id,
    name: access?.roleAssignments?.find(role => role.departmentId === id)?.departmentName || `Department ${id}`,
  })) : null;
  const departmentsQuery = useQuery({
    queryKey: ["assessment-departments", "options", user?.email, permission, source,
      scope, access?.globalPermissionCodes, scopedOptions],
    queryFn: () => scopedOptions ?? (source === "tree"
      ? departmentApi.getTree().then(flattenDepartments)
      : currentAccessApi.getDepartments(permission)),
    enabled: !isAccessLoading && !isAccessError && canSaveInformation,
    staleTime: 0,
  });
  const tenantOptions = (departmentsQuery.data ?? []).filter(department =>
    canAccessDepartment(permission, department.id));

  return { tenantOptions, departmentsQuery, canSaveInformation, isAccessLoading, isAccessError, refetchAccess };
}
