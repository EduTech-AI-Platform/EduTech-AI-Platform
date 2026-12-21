import type { EntityConfig, EntitySchema } from "@/shared/types";
import { staffRoleApi } from "../api/staff-role.api";
import { StaffRoleCreatePage } from "../pages/staff-role/StaffRoleCreatePage";
import { StaffRoleDetailPage } from "../pages/staff-role/StaffRoleDetailPage";
import { StaffRoleEditPage } from "../pages/staff-role/StaffRoleEditPage";

const staffRoleSchema: EntitySchema = {
  entityName: "staff_role",
  idField: "id",
  fields: [
    {
      name: "code",
      label: "Code",
      type: "text",
      sortable: true,
      bold: true,
      editable: false,
      filterable: true,
      filterType: "text",
    },
    {
      name: "name",
      label: "Name",
      type: "text",
      sortable: true,
      bold: true,
      editable: false,
    },
    {
      name: "description",
      label: "Description",
      type: "textarea",
      width: 320,
      expandable: true,
      editable: false,
    },
    {
      name: "isActive",
      label: "Status",
      type: "boolean",
      editable: false,
      filterable: true,
      filterType: "boolean",
      booleanLabels: {
        true: "Active",
        false: "Inactive",
        trueColor: "bg-emerald-100 text-emerald-700",
        falseColor: "bg-rose-100 text-rose-700",
      },
    },
  ],
};

export const entityConfig: EntityConfig = {
  name: "Staff Role",
  path: "/staff-roles",
  api: staffRoleApi,
  schema: staffRoleSchema,
  actionPages: {
    create: { path: "/staff-roles/create", component: StaffRoleCreatePage },
    edit: { path: "/staff-roles/:id/edit", component: StaffRoleEditPage },
    detail: { path: "/staff-roles/:id/detail", component: StaffRoleDetailPage },
  },
};
