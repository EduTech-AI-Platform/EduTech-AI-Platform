import { withUserManagementValidation } from "@/features/usermanagement/validation/schema-validation";
import { permissionApi, userApi } from "@/features/usermanagement/api";
import { auditableFieldsSchema, type EntityConfig, type EntitySchema, type FieldSchema, } from "@/shared/types";

const permissionSchema: EntitySchema = {
  entityName: "permission",
  idField: "id",
  fields: [
    { name: "name", label: "Name", type: "text", sortable: true, bold: true },
    { name: "code", label: "Permission Code", type: "text", sortable: true },
    { name: "description", label: "Description", type: "textarea", sortable: true },
    { name: "moduleCode", label: "Module", type: "text", sortable: true, filterable: true },
    { name: "functionCode", label: "Function", type: "text", sortable: true, filterable: true },
    { name: "resource", label: "Resource", type: "text", sortable: true, filterable: true },
    { name: "action", label: "Action", type: "text", sortable: true, filterable: true },
    ...(auditableFieldsSchema as FieldSchema[]),
  ],
};

export const entityConfig: EntityConfig = {
  formAppearance: "management",
    page: { actionsPlacement: "toolbar","title": "Permissions", "description": "Manage permission codes and the operations they authorize."},
  name: "Permission",
  path: "/permissions",
  api: permissionApi,
  auditUserApi: userApi,
  schema: withUserManagementValidation(permissionSchema),
};