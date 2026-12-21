import type { PermissionDTO } from "@/features/usermanagement/types";

export interface PermissionResourceGroup {
  resource: string;
  permissions: PermissionDTO[];
}

export interface PermissionModuleGroup {
  moduleCode: string;
  resources: PermissionResourceGroup[];
}

export function groupPermissionCatalog(permissions: PermissionDTO[]): PermissionModuleGroup[] {
  const modules = new Map<string, Map<string, PermissionDTO[]>>();

  permissions
    .filter((permission) => permission.isActive !== false)
    .forEach((permission) => {
      const moduleCode = permission.moduleCode || "UNASSIGNED";
      const resource = permission.resource || "GENERAL";
      const resources = modules.get(moduleCode) ?? new Map<string, PermissionDTO[]>();
      const items = resources.get(resource) ?? [];
      items.push(permission);
      resources.set(resource, items);
      modules.set(moduleCode, resources);
    });

  return [...modules.entries()]
    .sort(([left], [right]) => {
      if (left === "UNASSIGNED") return 1;
      if (right === "UNASSIGNED") return -1;
      return left.localeCompare(right);
    })
    .map(([moduleCode, resources]) => ({
      moduleCode,
      resources: [...resources.entries()]
        .sort(([left], [right]) => left.localeCompare(right))
        .map(([resource, items]) => ({
          resource,
          permissions: [...items].sort((left, right) =>
            (left.action || left.code || "").localeCompare(right.action || right.code || ""),
          ),
        })),
    }));
}
