import { withUserManagementValidation } from "@/features/usermanagement/validation/schema-validation";
import { permissionApi, userApi } from "@/features/usermanagement/api";
import { auditableFieldsSchema, type EntityConfig, type EntitySchema, type FieldSchema, } from "@/shared/types";

const permissionSchema: EntitySchema = {
  entityName: "permission",
  idField: "id",
  fields: [
    { name: "name", label: "Name", type: "text", sortable: true, bold: true },
    { name: "code", label: "Permission Code", type: "text", sortable: true, editable: false },
    { name: "description", label: "Description", type: "textarea", sortable: true },
    { name: "moduleCode", label: "Module", type: "select", sortable: true, filterable: true },
    { name: "resource", label: "Resource", type: "text", sortable: true, filterable: true, editable: false },
    { name: "action", label: "Action", type: "text", sortable: true, filterable: true, editable: false },
    ...(auditableFieldsSchema as FieldSchema[]).map((field) =>
      field.name === "isActive" ? { ...field, sortable: true } : field,
    ),
  ],
};

export const entityConfig: EntityConfig = {
  formAppearance: "management",
    page: { actionsPlacement: "toolbar","title": "Permissions", "description": "Manage permission codes and the operations they authorize."},
  name: "Permission",
  path: "/permissions",
  api: permissionApi,
  auditUserApi: userApi,
  permissionOverrides: { canCreate: false, canDelete: false, canImport: false },
  schema: withUserManagementValidation(permissionSchema),
};
