import { withUserManagementValidation } from "@/features/usermanagement/validation/schema-validation";
import { moduleApi, moduleGroupApi, permissionApi, userApi } from "@/features/usermanagement/api";
import { iconKeyOptions } from "@/shared/components/datatable/iconMap";
import { auditableFieldsSchema, type EntityConfig, type EntitySchema, type FieldSchema } from "@/shared/types";

const moduleSchema: EntitySchema = {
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
            label: "Module Group",
            type: "relation",
            editable: true,
            relation: {
                api: moduleGroupApi,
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
    page: { actionsPlacement: "toolbar","title": "Menus", "description": "Configure navigation items and their required permissions."},
    name: "Module",
    path: "/menus",
    api: moduleApi,
    auditUserApi: userApi,
    schema: withUserManagementValidation(moduleSchema),
};
