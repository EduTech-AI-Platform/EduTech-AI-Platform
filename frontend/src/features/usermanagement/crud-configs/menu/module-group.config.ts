import { withUserManagementValidation } from "@/features/usermanagement/validation/schema-validation";
import { moduleGroupApi, userApi } from "@/features/usermanagement/api";
import { auditableFieldsSchema, type EntityConfig, type EntitySchema, type FieldSchema, } from "@/shared/types";

const moduleGroupSchema: EntitySchema = {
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
    page: { actionsPlacement: "toolbar","title": "Menu Groups", "description": "Organize navigation items into module groups."},
  name: "Module Group",
  path: "/menu-groups",
  api: moduleGroupApi,
  auditUserApi: userApi,
  schema: withUserManagementValidation(moduleGroupSchema),
};
