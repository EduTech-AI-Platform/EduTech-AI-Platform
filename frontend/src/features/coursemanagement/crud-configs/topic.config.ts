import { createElement } from "react";
import { userApi } from "@/features/usermanagement/api";
import { topicApi } from "../api/topic.api";
import { technicalGroupApi } from "../api/technical-group.api";
import { TopicCreatePage } from "../pages/topic/TopicCreatePage";
import { TopicDetailPage } from "../pages/topic/TopicDetailPage";
import { TopicEditPage } from "../pages/topic/TopicEditPage";
import { TopicConfigurationPage } from "../pages/topic/TopicConfigurationPage";
import type {
  EntityConfig,
  EntitySchema,
} from "@/shared/types";

const topicSchema: EntitySchema = {
  entityName: "topic",
  idField: "id",
  fields: [
    {
      name: "code",
      label: "Topic Code",
      type: "text",
      sortable: true,
      bold: true,
      filterable: true,
      filterType: "text",
    },
    {
      name: "name",
      label: "Topic Name",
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
      name: "updatedAt",
      label: "Last Modified Date",
      type: "date",
      sortable: true,
      editable: false,
      filterable: true,
      filterType: "dateRange",
    },
    {
      name: "updatedBy",
      label: "Last Modified By",
      type: "number",
      sortable: true,
      editable: false,
      filterable: true,
      filterType: "text",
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
  ],
};

export const entityConfig: EntityConfig = {
  name: "Topic Configuration",
  path: "/topics",
  api: topicApi,
  auditUserApi: userApi,
  schema: topicSchema,
  actionPages: {
    create: {
      path: "/topics/create",
      component: TopicCreatePage,
    },
    edit: {
      path: "/topics/:id/edit",
      component: TopicEditPage,
    },
    detail: {
      path: "/topics/:id/detail",
      component: TopicDetailPage,
    },
  },
  cardRenderer: () => createElement(TopicConfigurationPage),
};
