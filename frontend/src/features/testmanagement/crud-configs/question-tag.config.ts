import { questionTagApi, questionTagGroupApi } from "@/features/testmanagement/api";
import type { EntityConfig, EntitySchema } from "@/shared/types";

const schema: EntitySchema = {
  entityName: "question-tag",
  idField: "id",
  fields: [
    { name: "name", label: "Tag name", type: "text", sortable: true, filterable: true, filterType: "text", bold: true },
    { name: "groupId", label: "Tag group", type: "relation", sortable: true, relation: { api: questionTagGroupApi, valueField: "id", labelField: "name" } },
    { name: "groupName", label: "Group", type: "text", sortable: true, editable: false },
    { name: "status", label: "Status", type: "select", sortable: true, filterable: true, filterType: "select", options: [{ label: "Active", value: "ACTIVE" }, { label: "Archived", value: "ARCHIVED" }], filterOptions: [{ label: "Active", value: "ACTIVE" }, { label: "Archived", value: "ARCHIVED" }] },
  ],
};

export const entityConfig: EntityConfig = { name: "Question Tags", path: "/question-tags", api: questionTagApi, schema };
