import type { EntityConfig, EntitySchema } from "@/shared/types";
import { classActivityApi } from "../api/class-activity.api";
import { ClassActivityCreatePage } from "../pages/class-activity/ClassActivityCreatePage";
import { ClassActivityEditPage } from "../pages/class-activity/ClassActivityEditPage";
import { ClassActivityDetailPage } from "../pages/class-activity/ClassActivityDetailPage";
import { CLASS_ACTIVITY_ACTION_LABELS } from "../utils/class-activity.utils";
const schema: EntitySchema = { entityName: "class_activity", idField: "id", fields: [
  { name: "id", label: "ID", type: "number", editable: false, sortable: true, visible: false },
  { name: "type", label: "Type", type: "select", editable: false, width: 120, filterable: true, filterType: "select",
    options: [{ label: "Comment", value: "COMMENT" }, { label: "History", value: "HISTORY" }] },
  { name: "trainingClassCode", label: "Class", type: "text", editable: false, width: 210, bold: true },
  { name: "actorDisplayName", label: "Performed By", type: "text", editable: false, sortable: true, width: 170 },
  { name: "action", label: "Action", type: "select", editable: false, width: 210, filterable: true, filterType: "select",
    options: Object.entries(CLASS_ACTIVITY_ACTION_LABELS).map(([value, label]) => ({ value, label })) },
  { name: "content", label: "Content", type: "textarea", editable: false, width: 320, expandable: true },
  { name: "reason", label: "Reason", type: "textarea", editable: false, width: 220, visible: false },
  { name: "createdAt", label: "Created At", type: "date", editable: false, sortable: true, width: 180, filterable: true, filterType: "dateRange" },
] };
export const entityConfig: EntityConfig = { name: "Class Activities", path: "/class-activities", api: classActivityApi, schema,
  defaultSort: [{ field: "createdAt", direction: "desc" }, { field: "id", direction: "desc" }],
  actionPages: {
    create: { path: "/class-activities/create", component: ClassActivityCreatePage },
    edit: { path: "/class-activities/:id/edit", component: ClassActivityEditPage },
    detail: { path: "/class-activities/:id/detail", component: ClassActivityDetailPage },
  },
};
