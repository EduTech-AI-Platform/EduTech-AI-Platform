import { userApi } from "@/features/usermanagement/api";
import { assessmentTypeApi } from "../api/assessment-type.api";
import { AssessmentTypeCreatePage } from "../pages/assessment-type/AssessmentTypeCreatePage";
import { AssessmentTypeDetailPage } from "../pages/assessment-type/AssessmentTypeDetailPage";
import { AssessmentTypeEditPage } from "../pages/assessment-type/AssessmentTypeEditPage";
import type {
  EntityConfig,
  EntitySchema,
  FieldSchema,
} from "@/shared/types";
import { auditableFieldsSchema } from "@/shared/types";

const assessmentTypeSchema: EntitySchema = {
  entityName: "assessment_type",
  idField: "id",
  fields: [
    {
      name: "code",
      label: "Type Code",
      type: "text",
      sortable: true,
      bold: true,
      filterable: true,
      filterType: "text",
    },
    {
      name: "name",
      label: "Type Name",
      type: "text",
      sortable: true,
      bold: true,
      filterable: true,
      filterType: "text",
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
  name: "Assessment Types",
  path: "/assessment-types",
  api: assessmentTypeApi,
  auditUserApi: userApi,
  schema: assessmentTypeSchema,
  actionPages: {
    create: {
      path: "/assessment-types/create",
      component: AssessmentTypeCreatePage,
    },
    edit: {
      path: "/assessment-types/:id/edit",
      component: AssessmentTypeEditPage,
    },
    detail: {
      path: "/assessment-types/:id/detail",
      component: AssessmentTypeDetailPage,
    },
  },
};
