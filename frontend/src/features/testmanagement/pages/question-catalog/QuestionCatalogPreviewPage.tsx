import { QuestionCatalogPage, questionCatalogIcons } from "@/features/testmanagement/components/QuestionCatalogPage";
import { useLocation } from "react-router-dom";

type DemoRecord = Record<string, any> & { id: string; status?: string };

const tagGroups: DemoRecord[] = [
  { id: "group-1", name: "Japanese Grammar", category: "CONCEPT", status: "ACTIVE", updatedAt: "2026-01-01T00:00:00" },
  { id: "group-2", name: "JLPT N5 Vocabulary", category: "LEARNING_OUTCOME", status: "ACTIVE", updatedAt: "2026-01-01T00:00:00" },
];

const tags: DemoRecord[] = [
  { id: "tag-1", name: "Particles", groupId: "group-1", groupName: "Japanese Grammar", status: "ACTIVE", updatedAt: "2026-01-01T00:00:00" },
  { id: "tag-2", name: "Greetings", groupId: "group-2", groupName: "JLPT N5 Vocabulary", status: "ACTIVE", updatedAt: "2026-01-01T00:00:00" },
];

const banks: DemoRecord[] = [
  { id: "bank-1", name: "JLPT N5 Basics", description: "Starter questions for Japanese learners.", tagIds: ["tag-1", "tag-2"], status: "ACTIVE", updatedAt: "2026-01-01T00:00:00" },
  { id: "bank-2", name: "Grammar Practice", description: "Practice common Japanese particles.", tagIds: ["tag-1"], status: "ACTIVE", updatedAt: "2026-01-01T00:00:00" },
];

const questions: DemoRecord[] = [
  { id: "question-1", bankId: "bank-1", type: "QUIZ", quizType: "SINGLE_CHOICE", difficulty: "EASY", content: "Choose the correct particle: わたし ___ 学生です。", explanation: "は marks the topic of the sentence.", answer: "は", points: 1, estimatedDurationSeconds: 30, options: [{ content: "は", isCorrect: true }, { content: "を", isCorrect: false }], status: "ACTIVE", revisionNumber: 1, updatedAt: "2026-01-01T00:00:00" },
  { id: "question-2", bankId: "bank-2", type: "QUIZ", quizType: "SINGLE_CHOICE", difficulty: "MEDIUM", content: "Choose the correct particle: 水 ___ 飲みます。", explanation: "を marks the direct object.", answer: "を", points: 2, estimatedDurationSeconds: 45, options: [{ content: "を", isCorrect: true }, { content: "に", isCorrect: false }], status: "ACTIVE", revisionNumber: 1, updatedAt: "2026-01-01T00:00:00" },
];

function createDemoApi(records: DemoRecord[]) {
  return {
    getPage: async ({ page, size }: { page: number; size: number }, search = "") => {
      const matching = records.filter((record) => JSON.stringify(record).toLowerCase().includes(search.toLowerCase()));
      const content = matching.slice(page * size, (page + 1) * size);
      return { content, items: content, page, size, totalElements: matching.length, totalPages: Math.max(1, Math.ceil(matching.length / size)) };
    },
    create: async (data: DemoRecord) => {
      const record = { ...data, id: crypto.randomUUID(), status: data.status ?? "ACTIVE", updatedAt: new Date().toISOString().slice(0, -1) };
      records.unshift(record);
      return record;
    },
    update: async (id: string, data: DemoRecord) => {
      const index = records.findIndex((record) => record.id === id);
      if (index < 0) throw new Error("Record not found.");
      records[index] = { ...records[index], ...data, updatedAt: new Date().toISOString().slice(0, -1) };
      return records[index];
    },
    delete: async (id: string) => {
      const index = records.findIndex((record) => record.id === id);
      if (index >= 0) records.splice(index, 1);
    },
  };
}

const groupApi = createDemoApi(tagGroups);
const tagApi = createDemoApi(tags);
const bankApi = createDemoApi(banks);
const questionApi = createDemoApi(questions);
const lookups = { groups: tagGroups, tags, banks };

const catalogs = {
  "/preview/question-tag-groups": {
    title: "Question Tag Groups", pathName: "question-tag-groups", queryKey: "preview-questionTagGroups", api: groupApi, icon: questionCatalogIcons.groups,
    description: "Organize tags by subject, course, and learning outcome.", emptyTitle: "No tag groups yet", emptyDescription: "Create your first group to organize tags for the Question Bank.",
    columns: [{ key: "name", label: "Group name" }, { key: "category", label: "Category" }, { key: "status", label: "Status" }],
    fields: [{ name: "name", label: "Group name", required: true }, { name: "category", label: "Category", kind: "select", required: true, options: ["TECHNOLOGY", "CONCEPT", "COURSE", "LEARNING_OUTCOME"] }],
  },
  "/preview/question-tags": {
    title: "Question Tags", pathName: "question-tags", queryKey: "preview-questionTags", api: tagApi, icon: questionCatalogIcons.tags,
    description: "Label questions by group for easy search and reuse.", emptyTitle: "No question tags yet", emptyDescription: "Create a tag and assign it to a group to organize questions.",
    columns: [{ key: "name", label: "Tag name" }, { key: "groupName", label: "Group" }, { key: "status", label: "Status" }],
    fields: [{ name: "name", label: "Tag name", required: true }, { name: "groupId", label: "Tag group", kind: "select", lookup: "groups", required: true }],
  },
  "/preview/question-banks": {
    title: "Question Banks", pathName: "question-banks", queryKey: "preview-questionBanks", api: bankApi, icon: questionCatalogIcons.banks,
    description: "Organize questions by topic and tags to prepare assessments.", emptyTitle: "No Question Banks yet", emptyDescription: "Create your first bank to collect reusable questions.",
    columns: [{ key: "name", label: "Bank name" }, { key: "tagIds", label: "Tags" }, { key: "status", label: "Status" }],
    fields: [{ name: "name", label: "Bank name", required: true }, { name: "description", label: "Description", kind: "textarea" }, { name: "tagIds", label: "Tag IDs (JSON array)", kind: "multi" }],
  },
  "/preview/questions": {
    title: "Questions", pathName: "questions", queryKey: "preview-questions", api: questionApi, icon: questionCatalogIcons.questions,
    description: "Create and manage questions by bank, format, and difficulty.", emptyTitle: "No questions yet", emptyDescription: "Create your first question to add content to a bank.",
    columns: [{ key: "content", label: "Question" }, { key: "type", label: "Type" }, { key: "difficulty", label: "Difficulty" }, { key: "points", label: "Points" }, { key: "status", label: "Status" }],
    fields: [{ name: "bankId", label: "Question Bank", kind: "select", lookup: "banks", required: true }, { name: "type", label: "Question type", kind: "select", options: ["QUIZ", "ESSAY"] }, { name: "quizType", label: "Quiz format", kind: "select", options: ["SINGLE_CHOICE", "MULTIPLE_CHOICE", "TRUE_FALSE", "SHORT_ANSWER"] }, { name: "difficulty", label: "Difficulty", kind: "select", options: ["EASY", "MEDIUM", "HARD"] }, { name: "content", label: "Question content", kind: "textarea", required: true }, { name: "points", label: "Points", kind: "number" }, { name: "estimatedDurationSeconds", label: "Estimated duration (seconds)", kind: "number" }, { name: "options", label: "Answer options (JSON array)", kind: "multi" }, { name: "answer", label: "Answer", kind: "textarea" }, { name: "explanation", label: "Explanation", kind: "textarea" }],
  },
} as const;

export default function QuestionCatalogPreviewPage() {
  const { pathname } = useLocation();
  const catalog = catalogs[pathname as keyof typeof catalogs] ?? catalogs["/preview/questions"];
  return <QuestionCatalogPage config={{ ...catalog, previewMode: true, lookups } as any} />;
}
