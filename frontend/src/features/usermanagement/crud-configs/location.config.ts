import { withUserManagementValidation } from "@/features/usermanagement/validation/schema-validation";
import { locationApi, userApi } from "@/features/usermanagement/api";
import { auditableFieldsSchema, type EntityConfig, type EntitySchema, type FieldSchema, } from "@/shared/types";

const locationSchema: EntitySchema = {
  entityName: "location",
  idField: "id",
  fields: [
    { name: "locationCode", label: "Location Code", type: "text", sortable: true, bold: true },
    { name: "locationName", label: "Location Name", type: "text", sortable: true },
    { name: "address", label: "Address", type: "textarea", sortable: true },
    ...(auditableFieldsSchema as FieldSchema[]),
  ],
};

export const entityConfig: EntityConfig = {
  formAppearance: "management",
    page: { actionsPlacement: "toolbar","title": "Locations", "description": "Manage the locations used by departments."},
  name: "Location",
  path: "/locations",
  api: locationApi,
  auditUserApi: userApi,
  schema: withUserManagementValidation(locationSchema),
};
