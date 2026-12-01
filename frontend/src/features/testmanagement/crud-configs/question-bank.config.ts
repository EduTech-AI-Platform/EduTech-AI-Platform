import { questionBankApi, questionTagApi } from "@/features/testmanagement/api";
import type { EntityConfig, EntitySchema } from "@/shared/types";

const statusOptions = [{ label: "Draft", value: "DRAFT" }, { label: "Published", value: "PUBLISHED" }, { label: "Archived", value: "ARCHIVED" }];

const schema: EntitySchema = {
  entityName: "question-bank",
  idField: "id",
  fields: [
    { name: "name", label: "Bank name", type: "text", sortable: true, filterable: true, filterType: "text", bold: true },
    { name: "description", label: "Description", type: "textarea", sortable: true },
    { name: "tagIds", label: "Tags", type: "relation", relation: { api: questionTagApi, valueField: "id", labelField: "name", multiple: true } },
    { name: "status", label: "Status", type: "select", sortable: true, filterable: true, filterType: "select", options: statusOptions, filterOptions: statusOptions },
  ],
};

export const entityConfig: EntityConfig = { name: "Question Banks", path: "/question-banks", api: questionBankApi, schema };
