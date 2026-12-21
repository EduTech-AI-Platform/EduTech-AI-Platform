import { withUserManagementValidation } from "@/features/usermanagement/validation/schema-validation";
import { navigationGroupApi, userApi } from "@/features/usermanagement/api";
import { auditableFieldsSchema, type EntityConfig, type EntitySchema, type FieldSchema, } from "@/shared/types";

const navigationGroupSchema: EntitySchema = {
  entityName: "module-group",
  idField: "id",
  fields: [
    {
      name: "name",
      label: "Name",
      type: "text",
      sortable: true,
      bold: true,
    },
    {
      name: "description",
      label: "Description",
      type: "textarea",
      sortable: true,
    },
    {
      name: "displayOrder",
      label: "Display Order",
      type: "number",
      sortable: true,
    },
    ...(auditableFieldsSchema as FieldSchema[]),
  ],
};

export const entityConfig: EntityConfig = {
  formAppearance: "management",
    page: { actionsPlacement: "toolbar","title": "Navigation Groups", "description": "Organize navigation items into sidebar groups."},
  name: "Navigation Group",
  path: "/menu-groups",
  api: navigationGroupApi,
  auditUserApi: userApi,
  schema: withUserManagementValidation(navigationGroupSchema),
};
