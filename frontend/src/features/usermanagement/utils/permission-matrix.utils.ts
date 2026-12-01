import type { PermissionDTO } from "@/features/usermanagement/types";

export interface PermissionFunctionGroup {
  functionCode: string;
  permissions: PermissionDTO[];
}

export interface PermissionModuleGroup {
  moduleCode: string;
  functions: PermissionFunctionGroup[];
}

export function groupPermissionCatalog(permissions: PermissionDTO[]): PermissionModuleGroup[] {
  const modules = new Map<string, Map<string, PermissionDTO[]>>();

  permissions
    .filter((permission) => permission.isActive !== false)
    .forEach((permission) => {
      const moduleCode = permission.moduleCode || permission.resource || "GENERAL";
      const functionCode = permission.functionCode || permission.resource || moduleCode;
      const functions = modules.get(moduleCode) ?? new Map<string, PermissionDTO[]>();
      const items = functions.get(functionCode) ?? [];
      items.push(permission);
      functions.set(functionCode, items);
      modules.set(moduleCode, functions);
    });

  return [...modules.entries()]
    .sort(([left], [right]) => left.localeCompare(right))
    .map(([moduleCode, functions]) => ({
      moduleCode,
      functions: [...functions.entries()]
        .sort(([left], [right]) => left.localeCompare(right))
        .map(([functionCode, items]) => ({
          functionCode,
          permissions: [...items].sort((left, right) =>
            (left.action || left.code || "").localeCompare(right.action || right.code || ""),
          ),
        })),
    }));
}