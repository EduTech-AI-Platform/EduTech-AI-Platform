import { userApi } from "@/features/usermanagement/api";
import { topicAssessmentApi } from "../api/topic-assessment.api";
import { TopicAssessmentCreatePage } from "../pages/topic-assessment/TopicAssessmentCreatePage";
import { TopicAssessmentDetailPage } from "../pages/topic-assessment/TopicAssessmentDetailPage";
import { TopicAssessmentEditPage } from "../pages/topic-assessment/TopicAssessmentEditPage";
import type {
  EntityConfig,
  EntitySchema,
  FieldSchema,
} from "@/shared/types";
import { auditableFieldsSchema } from "@/shared/types";

const topicAssessmentSchema: EntitySchema = {
  entityName: "topic_assessment",
  idField: "id",
  fields: [
    {
      name: "orderNo",
      label: "Order No",
      type: "number",
      sortable: true,
      bold: true,
    },
    {
      name: "topicCode",
      label: "Course Topic",
      type: "text",
      sortable: true,
      bold: true,
      filterable: true,
      filterType: "text",
    },
    {
      name: "assessmentTypeName",
      label: "Assessment Type",
      type: "text",
      sortable: true,
      bold: true,
      filterable: true,
      filterType: "text",
    },
    {
      name: "quantity",
      label: "Quantity",
      type: "number",
      sortable: true,
    },
    {
      name: "weightPercent",
      label: "Weight Percent (%)",
      type: "number",
      sortable: true,
    },
    {
      name: "note",
      label: "Note",
      type: "text",
    },
    ...(auditableFieldsSchema as FieldSchema[]),
  ],
};

export const entityConfig: EntityConfig = {
  name: "Topic Assessments",
  path: "/topic-assessments",
  api: topicAssessmentApi,
  auditUserApi: userApi,
  schema: topicAssessmentSchema,
  actionPages: {
    create: {
      path: "/topic-assessments/create",
      component: TopicAssessmentCreatePage,
    },
    edit: {
      path: "/topic-assessments/:id/edit",
      component: TopicAssessmentEditPage,
    },
    detail: {
      path: "/topic-assessments/:id/detail",
      component: TopicAssessmentDetailPage,
    },
  },
};
