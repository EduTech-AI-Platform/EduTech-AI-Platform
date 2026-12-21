import { withUserManagementValidation } from "@/features/usermanagement/validation/schema-validation";
import { navigationItemApi, navigationGroupApi, permissionApi, userApi } from "@/features/usermanagement/api";
import { iconKeyOptions } from "@/shared/components/datatable/iconMap";
import { auditableFieldsSchema, type EntityConfig, type EntitySchema, type FieldSchema } from "@/shared/types";

const navigationItemSchema: EntitySchema = {
    entityName: "module",
    idField: "id",
    fields: [
        {
            name: "title",
            label: "Title",
            type: "text",
            sortable: true,
            bold: true,
        },
        {
            name: "moduleGroupId",
            label: "Navigation Group",
            type: "relation",
            editable: true,
            relation: {
                api: navigationGroupApi,
                valueField: "id",
                labelField: "name",
            },
            filterable: true,
            filterType: "select",
        },
        {
            name: "url",
            label: "URL",
            type: "text",
            sortable: true,
        },
        {
            name: "icon",
            label: "Icon",
            type: "icon",
            options: iconKeyOptions,
            filterable: true,
            filterType: "select",
        },
        {
            name: "requiredPermissionCode",
            label: "Permission",
            type: "relation",
            editable: true,
            relation: {
                api: permissionApi,
                valueField: "code",
                labelField: "code",
            },
            filterable: true,
            filterType: "select",
        },
        {
            name: "displayOrder",
            label: "Display Order",
            type: "number",
            sortable: true,
        },
        ...(auditableFieldsSchema as FieldSchema[])
    ],
};

export const entityConfig: EntityConfig = {
  formAppearance: "management",
    page: { actionsPlacement: "toolbar","title": "Navigation Items", "description": "Configure navigation entries and their required permissions."},
    name: "Navigation Item",
    path: "/menus",
    api: navigationItemApi,
    auditUserApi: userApi,
    schema: withUserManagementValidation(navigationItemSchema),
};
