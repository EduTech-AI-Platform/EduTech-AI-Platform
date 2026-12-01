import type { EntityConfig, EntitySchema } from "@/shared/types";
import { topicActivityApi } from "../api/topic-activity.api";
import { getSessionOptionsPage } from "../api/topic-activity-lookups.api";
import { deliveryTypeApi } from "../api/delivery-type.api";
import { trainingFormatApi } from "../api/training-format.api";
import { TopicActivityCreatePage } from "../pages/topic-activity/TopicActivityCreatePage";
import { TopicActivityEditPage } from "../pages/topic-activity/TopicActivityEditPage";
import { TopicActivityDetailPage } from "../pages/topic-activity/TopicActivityDetailPage";

const topicActivitySchema: EntitySchema = {
  entityName: "topic_activity",
  idField: "id",
  fields: [
    {
      name: "sessionId", label: "Session", type: "relation", width: 240,
      editable: false, filterable: true, filterType: "select",
      relation: { api: { getPage: getSessionOptionsPage }, valueField: "id", labelField: "label", multiple: false },
    },
    { name: "orderNo", label: "Order No", type: "number", width: 80, sortable: true, editable: false },
    { name: "content", label: "Content", type: "textarea", width: 240, expandable: true, editable: false },
    {
      name: "deliveryTypeId", label: "Delivery Type", type: "relation", width: 140,
      editable: false, filterable: true, filterType: "select",
      relation: { api: deliveryTypeApi, valueField: "id", labelField: "name", multiple: false },
    },
    { name: "durationMinutes", label: "Duration (minutes)", type: "number", width: 140, sortable: true, editable: false },
    {
      name: "trainingFormatId", label: "Training Format", type: "relation", width: 140,
      editable: false, filterable: true, filterType: "select",
      relation: { api: trainingFormatApi, valueField: "id", labelField: "name", multiple: false },
    },
    {
      name: "isActive", label: "Status", type: "boolean", width: 100, editable: false,
      filterable: true, filterType: "boolean",
      booleanLabels: {
        true: "Active", false: "Inactive",
        trueColor: "bg-emerald-100 text-emerald-700", falseColor: "bg-rose-100 text-rose-700",
      },
    },
    { name: "updatedAt", label: "Updated At", type: "date", sortable: true, editable: false, visible: false },
  ],
};

export const entityConfig: EntityConfig = {
  name: "Topic Activity",
  path: "/topic-activities",
  api: topicActivityApi,
  schema: topicActivitySchema,
  actionPages: {
    create: { path: "/topic-activities/create", component: TopicActivityCreatePage },
    edit: { path: "/topic-activities/:id/edit", component: TopicActivityEditPage },
    detail: { path: "/topic-activities/:id/detail", component: TopicActivityDetailPage },
  },
};
