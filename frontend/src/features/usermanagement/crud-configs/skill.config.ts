import { withUserManagementValidation } from "@/features/usermanagement/validation/schema-validation";
import { skillApi, skillCategoryApi } from "@/features/usermanagement/api";
import { auditableFieldsSchema, type EntityConfig, type EntitySchema, type FieldSchema, } from "@/shared/types";

const skillSchema: EntitySchema = {
    entityName: "skill",
    idField: "id",
    fields: [
        {
            name: "code",
            voice: true,
            label: "Code",
            type: "text",
            sortable: true,
            bold: true,
        },
        {
            name: "name",
            voice: true,
            label: "Skill Name",
            type: "text",
            sortable: true,
        },
        {
            name: "categoryId",
            label: "Category",
            type: "relation",
            relation: {
                api: skillCategoryApi,
                valueField: "id",
                labelField: "name",
            },
            sortable: true,
            filterable: true,
        },
        ...(auditableFieldsSchema as FieldSchema[]),
    ],
};

export const entityConfig: EntityConfig = {
  formAppearance: "management",
    page: { actionsPlacement: "toolbar","title": "Skills", "description": "Manage the skills available for user profiles."},
    name: "Skill",
    path: "/skills",
    api: skillApi,
    auditUserApi: skillApi,
    schema: withUserManagementValidation(skillSchema),

};

