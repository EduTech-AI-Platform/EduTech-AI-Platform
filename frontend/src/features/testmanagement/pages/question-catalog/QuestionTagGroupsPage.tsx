import { questionTagGroupApi } from "@/features/testmanagement/api";
import { questionCatalogIcons, QuestionCatalogPage } from "@/features/testmanagement/components/QuestionCatalogPage";

export default function QuestionTagGroupsPage() {
  return <QuestionCatalogPage config={{
    title: "Question Tag Groups", pathName: "question-tag-groups", queryKey: "questionTagGroups", api: questionTagGroupApi, icon: questionCatalogIcons.groups,
    description: "Organize tags by subject, course, and learning outcome.", emptyTitle: "No tag groups yet", emptyDescription: "Create your first group to organize tags for the Question Bank.", showStats: false, showIndex: true, showListHeading: false, itemLabel: "groups",
    columns: [{ key: "name", label: "Group name" }, { key: "category", label: "Category" }, { key: "status", label: "Status" }],
    fields: [{ name: "name", label: "Group name", required: true, maxLength: 100 }, { name: "category", label: "Category", kind: "select", required: true, options: ["TECHNOLOGY", "CONCEPT", "COURSE", "LEARNING_OUTCOME"] }],
  }} />;
}

