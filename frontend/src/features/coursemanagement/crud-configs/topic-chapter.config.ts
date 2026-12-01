// ponytail: rely entirely on AutoCrudPage and ProTable; 0 custom page boilerplate needed
import { userApi } from "@/features/usermanagement/api";
import { topicApi } from "../api/topic.api";
import { topicChapterApi } from "../api/topic-chapter.api";
import {
  auditableFieldsSchema,
  type EntityConfig,
  type EntitySchema,
  type FieldSchema,
} from "@/shared/types";

const topicChapterSchema: EntitySchema = {
  entityName: "topic_chapter",
  idField: "id",
  fields: [
    {
      name: "topicId",
      label: "Topic",
      type: "relation",
      relation: {
        api: topicApi,
        valueField: "id",
        labelField: "name",
      },
      filterable: true,
      filterType: "select",
      sortable: true,
    },
    {
      name: "orderNo",
      label: "Order No",
      type: "number",
      sortable: true,
    },
    {
      name: "name",
      label: "Chapter Name",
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
  name: "Topic Chapter",
  path: "/topic-chapter",
  api: topicChapterApi,
  auditUserApi: userApi,
  schema: topicChapterSchema,
  defaultSort: [{ field: "id", direction: "desc" }],
};
