import { userApi } from "@/features/usermanagement/api";
import { trainingFormatApi } from "../api/training-format.api";
import { TrainingFormatCreatePage } from "../pages/training-format/TrainingFormatCreatePage";
import { TrainingFormatDetailPage } from "../pages/training-format/TrainingFormatDetailPage";
import { TrainingFormatEditPage } from "../pages/training-format/TrainingFormatEditPage";
import type {
  EntityConfig,
  EntitySchema,
  FieldSchema,
} from "@/shared/types";
import { auditableFieldsSchema } from "@/shared/types";

const trainingFormatSchema: EntitySchema = {
  entityName: "training_format",
  idField: "id",
  fields: [
    {
      name: "code",
      label: "Format Code",
      type: "text",
      sortable: true,
      bold: true,
      filterable: true,
      filterType: "text",
    },
    {
      name: "name",
      label: "Format Name",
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
  name: "Training Format",
  path: "/training-formats",
  api: trainingFormatApi,
  auditUserApi: userApi,
  schema: trainingFormatSchema,
  actionPages: {
    create: {
      path: "/training-formats/create",
      component: TrainingFormatCreatePage,
    },
    edit: {
      path: "/training-formats/:id/edit",
      component: TrainingFormatEditPage,
    },
    detail: {
      path: "/training-formats/:id/detail",
      component: TrainingFormatDetailPage,
    },
  },
};
