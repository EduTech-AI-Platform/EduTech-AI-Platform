import { userApi } from "@/features/usermanagement/api";
import { assessmentCategoryApi } from "@/features/testmanagement/api";
import {
  auditableFieldsSchema,
  type EntityConfig,
  type EntitySchema,
  type FieldSchema,
} from "@/shared/types";
import { AssessmentCategoryCreatePage } from "../pages/assessment-category/AssessmentCategoryCreatePage";
import { AssessmentCategoryEditPage } from "../pages/assessment-category/AssessmentCategoryEditPage";
import { AssessmentCategoryDetailPage } from "../pages/assessment-category/AssessmentCategoryDetailPage";

const assessmentCategorySchema: EntitySchema = {
  entityName: "assessment_category",
  permissionResource: "ASSESSMENT",
  idField: "id",
  fields: [
    { name: "code", label: "Code", type: "text", sortable: true, bold: true },
    { name: "name", label: "Name", type: "text", sortable: true },
    {
      name: "description",
      label: "Description",
      type: "textarea",
      sortable: true,
    },
    ...(auditableFieldsSchema as FieldSchema[]),
  ],
};

export const entityConfig: EntityConfig = {
  name: "Assessment Category",
  path: "/assessment-categories",
  api: assessmentCategoryApi,
  auditUserApi: userApi,
  schema: assessmentCategorySchema,
  actionPages: {
    create: {
      path: "/assessment-categories/create",
      component: AssessmentCategoryCreatePage,
    },
    edit: {
      path: "/assessment-categories/:id/edit",
      component: AssessmentCategoryEditPage,
    },
    detail: {
      path: "assessment-categories/:id/detail",
      component: AssessmentCategoryDetailPage,
    },
  },
};
