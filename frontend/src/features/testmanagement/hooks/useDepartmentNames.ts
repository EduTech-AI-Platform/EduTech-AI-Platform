import { useQuery } from "@tanstack/react-query";
import { departmentApi } from "@/features/usermanagement/api/department.api";
import type { DepartmentTreeDTO } from "@/features/usermanagement/types";
import { usePermissions } from "@/shared/hooks/usePermissions";

function indexDepartments(departments: DepartmentTreeDTO[]): Record<number, string> {
  const names: Record<number, string> = {};
  const visit = (nodes: DepartmentTreeDTO[]) => {
    for (const department of nodes) {
      names[department.id] = department.name;
      visit(department.children ?? []);
    }
  };
  visit(departments);
  return names;
}

export function useDepartmentNames(enabled = true) {
  const { user } = usePermissions();
  const departmentsQuery = useQuery({
    queryKey: ["exam-department-names", user?.email],
    queryFn: departmentApi.getTree,
    select: indexDepartments,
    enabled,
    staleTime: 60_000,
  });
  const departmentName = (id?: number | null): string => {
    if (id == null) return "Not specified";
    if (departmentsQuery.isPending) return "Loading department...";
    return departmentsQuery.data?.[id]?.trim() || "Department unavailable";
  };
  return { departmentName, departmentsQuery };
}
