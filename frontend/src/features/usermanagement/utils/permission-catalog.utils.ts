import type { PermissionCatalogDTO } from "@/features/usermanagement/types/permission-catalog";

export function buildPermissionCatalogOptions(catalog: PermissionCatalogDTO) {
  const modules = catalog.modules.map((module) => ({
    label: `${module.name} (${module.code})${module.isActive === false ? " — Inactive" : ""}`,
    value: module.code,
    disabled: module.isActive === false,
  }));
  return { modules };
}
