import type { EntityConfig, EntitySchema } from "@/shared/types";
import { traineeTypeApi } from "../api/trainee-type.api";
import { TraineeTypeCreatePage } from "../pages/trainee-type/TraineeTypeCreatePage";
import { TraineeTypeDetailPage } from "../pages/trainee-type/TraineeTypeDetailPage";
import { TraineeTypeEditPage } from "../pages/trainee-type/TraineeTypeEditPage";

const traineeTypeSchema: EntitySchema = {
  entityName: "trainee_type",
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
  name: "Trainee Type",
  path: "/trainee-types",
  api: traineeTypeApi,
  schema: traineeTypeSchema,
  actionPages: {
    create: { path: "/trainee-types/create", component: TraineeTypeCreatePage },
    edit: { path: "/trainee-types/:id/edit", component: TraineeTypeEditPage },
    detail: { path: "/trainee-types/:id/detail", component: TraineeTypeDetailPage },
  },
};
