import type { DepartmentTreeDTO } from "@/features/usermanagement/types";

export type DepartmentOption = {
  id: number;
  label: string;
};

const PATH_SEPARATOR = " / ";
const UNNAMED_DEPARTMENT_PREFIX = "Department";

const departmentName = (department: DepartmentTreeDTO) =>
  department.name ||
  department.code ||
  `${UNNAMED_DEPARTMENT_PREFIX} ${department.id}`;

export function flattenDepartmentTree(
  departments: DepartmentTreeDTO[],
  parentPath = "",
): DepartmentOption[] {
  return departments.flatMap((department) => {
    const name = departmentName(department);
    const path = parentPath ? `${parentPath}${PATH_SEPARATOR}${name}` : name;
    return [
      { id: Number(department.id), label: path },
      ...flattenDepartmentTree(department.children ?? [], path),
    ];
  });
}
