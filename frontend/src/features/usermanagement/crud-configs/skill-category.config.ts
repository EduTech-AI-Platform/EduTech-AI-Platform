import { withUserManagementValidation } from "@/features/usermanagement/validation/schema-validation";
import { skillCategoryApi } from "@/features/usermanagement/api";
import SkillCategoryCreatePage from "@/features/usermanagement/pages/skill-category/SkillCategoryCreatePage";
import SkillCategoryDetailPage from "@/features/usermanagement/pages/skill-category/SkillCategoryDetailPage";
import { auditableFieldsSchema, type EntityConfig, type EntitySchema, type FieldSchema, } from "@/shared/types";

const skillCategorySchema: EntitySchema = {
    entityName: "skill-category",
    idField: "id",
    fields: [
        {
            name: "name",
            label: "Category Name",
            type: "text",
            sortable: true,
            bold: true,
        },
        {
            name: "description",
            label: "Description",
            type: "text",
        },
        ...(auditableFieldsSchema as FieldSchema[]),
    ],
};

export const entityConfig: EntityConfig = {
  formAppearance: "management",
    page: { actionsPlacement: "toolbar","title": "Skill Categories", "description": "Organize skills into reusable categories."},
    name: "Skill Category",
    path: "/skill-categories",
    api: skillCategoryApi,
    auditUserApi: skillCategoryApi,
    schema: withUserManagementValidation(skillCategorySchema),
    actionPages: {
        create: {
            path: "create",
            component: SkillCategoryCreatePage,
        },
        edit: {
            path: ":id/edit",
            component: SkillCategoryCreatePage,
        },
        detail: {
            path: ":id",
            component: SkillCategoryDetailPage,
        },
    },
};