import { createElement } from "react";
import type { EntityConfig, EntitySchema } from "@/shared/types";
import { permissionModuleApi } from "@/features/usermanagement/api/permission-module.api";
import { PermissionModuleRowActions } from "@/features/usermanagement/components/permission-module/PermissionModuleRowActions";

const schema: EntitySchema = {
  entityName: "permission-module",
  idField: "id",
  fields: [
    { name: "code", label: "Module Code", type: "text", sortable: true, filterable: true, bold: true, readOnlyOnEdit: true, validation: { required: true, maxLength: 100 } },
    { name: "name", label: "Name", type: "text", sortable: true, filterable: true, validation: { required: true, maxLength: 150 } },
    { name: "description", label: "Description", type: "textarea", sortable: true, validation: { maxLength: 255 } },
    { name: "displayOrder", label: "Display Order", type: "number", sortable: true, validation: { integer: true, min: 0 } },
    { name: "permissionCount", label: "Permissions", type: "number", sortable: false, editable: false },
    { name: "isActive", label: "Status", type: "boolean", sortable: true, filterable: true, filterType: "boolean", editable: false },
  ],
};

export const entityConfig: EntityConfig = {
  formAppearance: "management",
  page: { title: "Permission Modules", description: "Organize backend-registered permissions into manageable modules.", actionsPlacement: "toolbar" },
  name: "Permission Module",
  path: "/permission-modules",
  api: permissionModuleApi,
  schema,
  permissionOverrides: { canDelete: false, canImport: false, canExport: false },
  extraRowActions: (row) => createElement(PermissionModuleRowActions, { module: row }),
};
