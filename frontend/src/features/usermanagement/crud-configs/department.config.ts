import { withUserManagementValidation } from "@/features/usermanagement/validation/schema-validation";
import { departmentApi, locationApi, userApi } from "@/features/usermanagement/api";
import { type EntityConfig, type EntitySchema, } from "@/shared/types";

const departmentSchema: EntitySchema = {
  entityName: "department",
  idField: "id",
  fields: [
    { name: "code", label: "Code", type: "text", sortable: true, visible: true },
    { name: "name", label: "Name", type: "text", sortable: true, bold: true },
    { name: "description", label: "Description", type: "textarea", visible: false },
    // Not filterable: on the Location & Department page the location is chosen in the left panel.
    { name: "locationId", label: "Location", type: "relation", editable: true, relation: { api: locationApi, valueField: "id", labelField: "locationName" } },
    { name: "parentDepartmentId", label: "Parent Department", type: "relation", defaultValue: null, editable: true, relation: { api: { getPage: departmentApi.getParentOptions }, valueField: "id", labelField: "name" }, filterable: true, filterType: "select" },
    { name: "userCount", label: "Direct Users", type: "number", sortable: false, editable: false, visible: false },
    { name: "isActive", label: "Status", type: "boolean", defaultValue: true, booleanLabels: { true: "Active", false: "Inactive" }, filterable: true, filterType: "boolean", width: 70 },
    { name: "createdAt", label: "Created At", type: "date", sortable: true, editable: false, visible: false, filterable: true, filterType: "dateRange" },
    { name: "updatedAt", label: "Updated At", type: "date", sortable: true, editable: false, visible: false, filterable: true, filterType: "dateRange" },
    { name: "createdBy", label: "Created By", type: "number", sortable: true, editable: false, visible: false, filterable: true, filterType: "text" },
    { name: "updatedBy", label: "Updated By", type: "number", sortable: true, editable: false, visible: false, filterable: true, filterType: "text" },
  ],
};

export const entityConfig: EntityConfig = {
  formAppearance: "management",
  page: { actionsPlacement: "toolbar", "title": "Location & Department", "description": "Manage locations and the department hierarchy." },
  name: "Department",
  path: "/location-department",
  api: departmentApi,
  auditUserApi: userApi,
  schema: withUserManagementValidation(departmentSchema),
};
