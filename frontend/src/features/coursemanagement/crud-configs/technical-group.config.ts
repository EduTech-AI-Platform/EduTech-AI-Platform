import { userApi } from "@/features/usermanagement/api";
import { technicalGroupApi } from "../api/technical-group.api";
import { TechnicalGroupCreatePage } from "../pages/technical-group/TechnicalGroupCreatePage";
import { TechnicalGroupDetailPage } from "../pages/technical-group/TechnicalGroupDetailPage";
import { TechnicalGroupEditPage } from "../pages/technical-group/TechnicalGroupEditPage";
import type { EntityConfig, EntitySchema, FieldSchema } from "@/shared/types";
import { auditableFieldsSchema } from "@/shared/types";

const technicalGroupSchema: EntitySchema = {
  entityName: "technical_group",
  idField: "id",
  fields: [
    {
      name: "code",
      label: "Group Code",
      type: "text",
      sortable: true,
      bold: true,
      filterable: true,
      filterType: "text",
    },
    {
      name: "name",
      label: "Group Name",
      type: "text",
      sortable: true,
      bold: true,
      filterable: true,
      filterType: "text",
    },
    ...(auditableFieldsSchema as FieldSchema[]),
  ],
};

export const entityConfig: EntityConfig = {
  name: "Technical Groups",
  path: "/technical-groups",
  api: technicalGroupApi,
  auditUserApi: userApi,
  schema: technicalGroupSchema,
  actionPages: {
    create: {
      path: "/technical-groups/create",
      component: TechnicalGroupCreatePage,
    },
    edit: {
      path: "/technical-groups/:id/edit",
      component: TechnicalGroupEditPage,
    },
    detail: {
      path: "/technical-groups/:id/detail",
      component: TechnicalGroupDetailPage,
    },
  },
};
