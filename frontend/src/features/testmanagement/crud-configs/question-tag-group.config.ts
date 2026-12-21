import { questionTagGroupApi } from "@/features/testmanagement/api";
import type { EntityConfig, EntitySchema } from "@/shared/types";

const schema: EntitySchema = {
  entityName: "question-tag-group",
  idField: "id",
  fields: [
    { name: "name", label: "Group name", type: "text", sortable: true, filterable: true, filterType: "text", bold: true },
    {
      name: "category", label: "Category", type: "select", sortable: true, filterable: true, filterType: "select",
      options: ["TECHNOLOGY", "CONCEPT", "COURSE", "LEARNING_OUTCOME"].map((value) => ({ label: value.replaceAll("_", " "), value })),
      filterOptions: ["TECHNOLOGY", "CONCEPT", "COURSE", "LEARNING_OUTCOME"].map((value) => ({ label: value.replaceAll("_", " "), value })),
    },
    { name: "status", label: "Status", type: "select", sortable: true, filterable: true, filterType: "select", options: [{ label: "Active", value: "ACTIVE" }, { label: "Archived", value: "ARCHIVED" }], filterOptions: [{ label: "Active", value: "ACTIVE" }, { label: "Archived", value: "ARCHIVED" }] },
  ],
};

export const entityConfig: EntityConfig = { name: "Question Tag Groups", path: "/question-tag-groups", api: questionTagGroupApi, schema };
