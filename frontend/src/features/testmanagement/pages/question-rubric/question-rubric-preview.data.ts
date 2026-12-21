import { baseCriteria, criterionErrors, type Criterion, type PreviewRubric } from "../rubric-management/rubric-preview.data";
export const QUESTION_PREVIEW_STORAGE = "fams-question-rubric-ui-v1";
export interface QuestionRevision {
  version: number; title: string; content: string; bank: string; type: "ESSAY" | "CODING";
  difficulty: "Easy" | "Medium" | "Hard"; tags: string; criteria: Criterion[]; savedAt: string;
  /** Rubric chọn từ thư viện và dùng nguyên vẹn: tiêu chí chỉ đọc, lưu chỉ gửi id. */
  libraryRubric?: { id: string; title: string };
}
export interface PreviewQuestion {
  id: string;
  bankId?: string;
  rubricId?: string;
  updatedAt?: string;
  historyLoaded?: boolean;
  revisions: QuestionRevision[];
}
export interface RubricGenerationInput {
  questionTitle: string;
  questionContent: string;
  questionType: "ESSAY" | "CODING";
  criterionCount: number;
  additionalInstructions: string;
}
export interface QuestionRubricGateway {
  generateRubric?: (input: RubricGenerationInput) => Promise<Criterion[]>;
  listBankNames?: () => Promise<string[]>;
  getHistory?: (questionId: string) => Promise<QuestionRevision[]>;
  listQuestions: () => Promise<{ questions: PreviewQuestion[]; bankNames: string[] }>;
  getQuestion: (questionId: string, includeHistory?: boolean) => Promise<PreviewQuestion>;
  saveQuestion: (draft: QuestionRevision, existing?: PreviewQuestion) => Promise<PreviewQuestion>;
  /** Rubric trong thư viện (trang Rubrics) để gắn vào câu hỏi. */
  listLibraryRubrics?: () => Promise<PreviewRubric[]>;
}
export function newQuestionDraft(): QuestionRevision {
  return { version: 1, title: "", content: "", bank: "Java Fundamentals", type: "ESSAY", difficulty: "Medium", tags: "", criteria: [], savedAt: "" };
}
export function validateQuestionDraft(draft: QuestionRevision): string[] {
  return [...(!draft.title.trim() ? ["Enter a question title."] : []), ...(!draft.content.trim() ? ["Enter the question content."] : []), ...criterionErrors(draft.criteria)];
}
export function sampleQuestions(): PreviewQuestion[] {
  const first: QuestionRevision = { ...newQuestionDraft(), title: "Explain encapsulation in Java", content: "Explain encapsulation in Java. Describe how private fields and validated methods protect an object, and give a practical example.", tags: "java, oop", criteria: baseCriteria(), savedAt: "2026-10-30" };
  const second: QuestionRevision = { ...newQuestionDraft(), title: "Implement a thread-safe connection pool", content: "Implement a bounded connection pool in Java. Explain thread safety, acquisition timeouts, resource cleanup and the complexity of your solution.", type: "CODING", difficulty: "Hard", bank: "Programming Challenges", tags: "java, concurrency", criteria: baseCriteria().map((item, index) => ({ ...item, name: ["Thread safety and correctness", "Resource lifecycle and timeouts", "Design explanation and readability"][index] })), savedAt: "2026-10-30" };
  return [{ id: "encapsulation", revisions: [first] }, { id: "connection-pool", revisions: [second] }];
}
export function loadPreviewQuestions(): PreviewQuestion[] {
  try { const value = sessionStorage.getItem(QUESTION_PREVIEW_STORAGE); if (value) return JSON.parse(value); } catch { /* Keep preview usable when storage is unavailable. */ }
  return sampleQuestions();
}
