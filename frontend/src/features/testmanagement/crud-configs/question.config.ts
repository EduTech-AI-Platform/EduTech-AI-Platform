import { questionApi, questionBankApi } from "@/features/testmanagement/api";
import type { EntityConfig, EntitySchema } from "@/shared/types";

const questionTypeOptions = [{ label: "Quiz", value: "QUIZ" }, { label: "Essay", value: "ESSAY" }];
const quizTypeOptions = ["SINGLE_CHOICE", "MULTIPLE_CHOICE", "TRUE_FALSE", "SHORT_ANSWER"].map((value) => ({ label: value.replaceAll("_", " "), value }));
const difficultyOptions = ["EASY", "MEDIUM", "HARD"].map((value) => ({ label: value, value }));
const statusOptions = ["ACTIVE", "ARCHIVED"].map((value) => ({ label: value, value }));

const schema: EntitySchema = {
  entityName: "question",
  idField: "id",
  fields: [
    { name: "bankId", label: "Question Bank", type: "relation", sortable: true, relation: { api: questionBankApi, valueField: "id", labelField: "name" } },
    { name: "content", label: "Question", type: "textarea", sortable: true, filterable: true, filterType: "text", bold: true, minWidth: 260 },
    { name: "type", label: "Type", type: "select", sortable: true, filterable: true, filterType: "select", options: questionTypeOptions, filterOptions: questionTypeOptions },
    { name: "quizType", label: "Quiz format", type: "select", sortable: true, filterable: true, filterType: "select", options: quizTypeOptions, filterOptions: quizTypeOptions },
    { name: "difficulty", label: "Difficulty", type: "select", sortable: true, filterable: true, filterType: "select", options: difficultyOptions, filterOptions: difficultyOptions },
    { name: "points", label: "Points", type: "number", sortable: true },
    { name: "estimatedDurationSeconds", label: "Duration (seconds)", type: "number", sortable: true },
    { name: "answer", label: "Answer", type: "textarea" },
    { name: "explanation", label: "Explanation", type: "textarea" },
    { name: "options", label: "Options", type: "textarea" },
    { name: "status", label: "Status", type: "select", sortable: true, filterable: true, filterType: "select", options: statusOptions, filterOptions: statusOptions },
    { name: "revisionNumber", label: "Revision", type: "number", sortable: true, editable: false },
  ],
};

export const entityConfig: EntityConfig = { name: "Questions", path: "/questions", api: questionApi, schema };
