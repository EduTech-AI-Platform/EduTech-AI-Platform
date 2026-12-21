import { questionApi } from "@/features/testmanagement/api";
import { questionCatalogIcons, QuestionCatalogPage } from "@/features/testmanagement/components/QuestionCatalogPage";

export default function QuestionsPage() {
  return <QuestionCatalogPage config={{
    title: "Questions", pathName: "questions", queryKey: "questions", api: questionApi, icon: questionCatalogIcons.questions,
    description: "Create and manage questions by bank, format, and difficulty.", emptyTitle: "No questions yet", emptyDescription: "Create your first question to add content to a bank.",
    columns: [{ key: "content", label: "Question" }, { key: "type", label: "Type" }, { key: "difficulty", label: "Difficulty" }, { key: "points", label: "Points" }, { key: "status", label: "Status" }],
    fields: [{ name: "bankId", label: "Question Bank", kind: "select", lookup: "banks", required: true }, { name: "type", label: "Question type", kind: "select", options: ["QUIZ", "ESSAY"], required: true }, { name: "quizType", label: "Quiz format", kind: "select", options: ["SINGLE_CHOICE", "MULTIPLE_CHOICE", "TRUE_FALSE", "SHORT_ANSWER"], required: true }, { name: "difficulty", label: "Difficulty", kind: "select", options: ["EASY", "MEDIUM", "HARD"], required: true }, { name: "content", label: "Question content", kind: "textarea", required: true, maxLength: 10000 }, { name: "points", label: "Points", kind: "number", required: true }, { name: "estimatedDurationSeconds", label: "Estimated duration (seconds)", kind: "number" }, { name: "options", label: "Answer options (JSON array)", kind: "multi" }, { name: "answer", label: "Answer", kind: "textarea", maxLength: 2000 }, { name: "explanation", label: "Explanation", kind: "textarea", maxLength: 10000 }],
  }} />;
}
