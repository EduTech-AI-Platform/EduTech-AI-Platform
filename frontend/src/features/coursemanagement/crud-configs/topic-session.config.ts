// ponytail: rely entirely on AutoCrudPage and ProTable; 0 custom page boilerplate needed
import { userApi } from "@/features/usermanagement/api";
import { topicChapterApi } from "../api/topic-chapter.api";
import { topicSessionApi } from "../api/topic-session.api";
import {
  auditableFieldsSchema,
  type EntityConfig,
  type EntitySchema,
  type FieldSchema,
} from "@/shared/types";

// ponytail: enrich chapter options with topic name and order to distinguish duplicate chapter names
const chapterLookupApi = {
  getPage: async (pagination: any, search?: string, filter?: any) => {
    const res = await topicChapterApi.getPage(pagination, search, filter);
    return {
      ...res,
      content: (res.content || []).map((c: any) => ({
        ...c,
        displayLabel: c.topicName
          ? `[${c.topicName}] Chapter ${c.orderNo ?? ""}: ${c.name}`
          : `Chapter ${c.orderNo ?? ""}: ${c.name}`,
      })),
    };
  },
};

const topicSessionSchema: EntitySchema = {
  entityName: "topic_session",
  idField: "id",
  fields: [
    {
      name: "chapterId",
      label: "Chapter",
      type: "relation",
      relation: {
        api: chapterLookupApi,
        valueField: "id",
        labelField: "displayLabel",
      },
      filterable: true,
      filterType: "select",
      sortable: true,
    },
    {
      name: "sessionNo",
      label: "Session No",
      type: "number",
      sortable: true,
      bold: true,
    },
    {
      name: "content",
      label: "Content",
      type: "text",
      sortable: true,
      filterable: true,
      filterType: "text",
    },
    {
      name: "note",
      label: "Note",
      type: "textarea",
    },
    ...(auditableFieldsSchema as FieldSchema[]),
  ],
};

export const entityConfig: EntityConfig = {
  name: "Topic Session",
  path: "/topic-session",
  api: topicSessionApi,
  auditUserApi: userApi,
  schema: topicSessionSchema,
  defaultSort: [{ field: "id", direction: "desc" }],
};
