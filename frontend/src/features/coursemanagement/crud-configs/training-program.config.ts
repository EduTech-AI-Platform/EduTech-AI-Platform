import { createElement } from "react";
import { userApi } from "@/features/usermanagement/api";
import { trainingProgramApi } from "../api/training-program.api";
import { technicalGroupApi } from "../api/technical-group.api";
import { academyBrandApi } from "../api/academy-brand.api";
import { TrainingProgramCreatePage } from "../pages/training-program/TrainingProgramCreatePage";
import { TrainingProgramDetailPage } from "../pages/training-program/TrainingProgramDetailPage";
import { TrainingProgramEditPage } from "../pages/training-program/TrainingProgramEditPage";
import { TrainingProgramListPage } from "../pages/training-program/TrainingProgramListPage";
import type { EntityConfig, EntitySchema } from "@/shared/types";

const trainingProgramSchema: EntitySchema = {
  entityName: "training-program",
  idField: "id",
  fields: [
    {
      name: "code",
      label: "Program Code",
      type: "text",
      sortable: true,
      bold: true,
      filterable: true,
      filterType: "text",
    },
    {
      name: "version",
      label: "Version",
      type: "text",
      sortable: true,
      filterable: true,
      filterType: "text",
    },
    {
      name: "name",
      label: "Program Name",
      type: "text",
      sortable: true,
      bold: true,
      filterable: true,
      filterType: "text",
    },
    {
      name: "technicalGroupId",
      label: "Technical Group",
      type: "relation",
      relation: {
        api: technicalGroupApi,
        valueField: "id",
        labelField: "name",
      },
      filterable: true,
      filterType: "select",
    },
    {
      name: "academyBrandId",
      label: "Academy Brand",
      type: "relation",
      relation: {
        api: academyBrandApi,
        valueField: "id",
        labelField: "name",
      },
      filterable: true,
      filterType: "select",
    },
    {
      name: "status",
      label: "Status",
      type: "select",
      options: [
        { label: "Active", value: "ACTIVE" },
        { label: "Draft", value: "DRAFT" },
        { label: "Inactive", value: "INACTIVE" },
      ],
      filterable: true,
      filterType: "select",
    },
    {
      name: "totalTopics",
      label: "Total Topics",
      type: "number",
      sortable: true,
      editable: false,
    },
    {
      name: "updatedAt",
      label: "Last Modified Date",
      type: "date",
      sortable: true,
      editable: false,
      filterable: true,
      filterType: "dateRange",
    },
  ],
};

export const entityConfig: EntityConfig = {
  name: "Training Programs",
  path: "/training-programs",
  api: trainingProgramApi,
  auditUserApi: userApi,
  schema: trainingProgramSchema,
  defaultSort: [
    { field: "createdAt", direction: "desc" },
    { field: "id", direction: "desc" },
  ],
  actionPages: {
    create: {
      path: "/training-programs/create",
      component: TrainingProgramCreatePage,
    },
    edit: {
      path: "/training-programs/:id/edit",
      component: TrainingProgramEditPage,
    },
    detail: {
      path: "/training-programs/:id/detail",
      component: TrainingProgramDetailPage,
    },
  },
  cardRenderer: () => createElement(TrainingProgramListPage),
};
