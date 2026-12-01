import { withUserManagementValidation } from "@/features/usermanagement/validation/schema-validation";
import type { EntityConfig, EntitySchema } from "@/shared/types";
import { levelApi } from "../api/level.api";

const schema: EntitySchema = {
  entityName: "user_level",
  idField: "id",
  fields: [
    { name: "code", label: "Code", type: "text", sortable: true, filterable: true, filterType: "text", bold: true },
    { name: "name", label: "Name", type: "text", sortable: true, filterable: true, filterType: "text" },
    { name: "type", label: "Type", type: "text", sortable: true, filterable: true, filterType: "text" },
    { name: "description", label: "Description", type: "textarea" },
    { name: "isActive", label: "Status", type: "boolean", filterable: true, filterType: "boolean" },
  ],
};

export const entityConfig: EntityConfig = {
  formAppearance: "management",
    page: { actionsPlacement: "toolbar","title": "User Levels", "description": "Manage the levels assigned to users."},
  name: "User Levels",
  path: "/user-levels",
  api: levelApi,
  schema: withUserManagementValidation(schema),
};
