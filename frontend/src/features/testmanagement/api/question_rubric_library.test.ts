import { beforeEach, describe, expect, it, vi } from "vitest";

const catalog = vi.hoisted(() => ({
  questionApi: { create: vi.fn(), update: vi.fn() },
  questionBankApi: { getById: vi.fn(), getVisiblePage: vi.fn(), moveToDraft: vi.fn(), create: vi.fn() },
}));
const http = vi.hoisted(() => ({ get: vi.fn() }));
vi.mock("./question_catalog.api", () => catalog);
vi.mock("@/shared/api/axios", () => ({ default: http }));

import { createQuestionRubricHttpGateway, mapQuestionDtoToRevision } from "./question_rubric_http.api";
import { newQuestionDraft } from "../pages/question-rubric/question-rubric-preview.data";

beforeEach(() => {
  vi.resetAllMocks();
  catalog.questionBankApi.getById.mockResolvedValue({ id: "bank-1", status: "DRAFT", name: "Java" });
  catalog.questionApi.update.mockResolvedValue({ id: "q-1" });
  http.get.mockResolvedValue({ data: { id: "q-1", type: "ESSAY", content: "Explain inheritance." } });
});

describe("question title, tags and library rubric", () => {
  it("reads the question's own title and tags instead of the rubric's", () => {
    const revision = mapQuestionDtoToRevision({ title: "Inheritance", tags: "java, oop", rubricTitle: "Shared OOP rubric", rubricDescription: "Rubric notes", content: "Explain." });
    expect(revision.title).toBe("Inheritance");
    expect(revision.tags).toBe("java, oop");
  });

  it("keeps reading older questions that stored the title in the rubric", () => {
    const revision = mapQuestionDtoToRevision({ rubricTitle: "Old title", rubricDescription: "old, tags", content: "Explain." });
    expect(revision.title).toBe("Old title");
    expect(revision.tags).toBe("old, tags");
  });

  it("marks a question that uses a library rubric as is", () => {
    const revision = mapQuestionDtoToRevision({ rubricId: "r-9", rubricFromLibrary: true, rubricTitle: "Shared OOP rubric", content: "Explain." });
    expect(revision.libraryRubric).toEqual({ id: "r-9", title: "Shared OOP rubric" });
    expect(mapQuestionDtoToRevision({ rubricId: "r-1", rubricFromLibrary: false, content: "Explain." }).libraryRubric).toBeUndefined();
  });

  it("saves a library rubric by its id only, without sending criteria back", async () => {
    const draft = { ...newQuestionDraft(), title: "Inheritance", tags: "java", content: "Explain inheritance.", libraryRubric: { id: "r-9", title: "Shared OOP rubric" },
      criteria: [{ id: "c-1", name: "Accuracy", description: "", points: "6" }, { id: "c-2", name: "Example", description: "", points: "4" }] };
    await createQuestionRubricHttpGateway().saveQuestion(draft, { id: "q-1", bankId: "bank-1", rubricId: "r-1", updatedAt: "2026-12-09T10:00:00", revisions: [] });
    const payload = catalog.questionApi.update.mock.calls[0][1];
    expect(payload).toMatchObject({ title: "Inheritance", tags: "java", rubricId: "r-9", points: 10, expectedUpdatedAt: "2026-12-09T10:00:00" });
    expect(payload.rubricCriteria).toBeUndefined();
    expect(payload.rubricTitle).toBeUndefined();
  });

  it("saves its own rubric with the question title and tags", async () => {
    const draft = { ...newQuestionDraft(), title: "Encapsulation", tags: "oop", content: "Explain.", criteria: [{ id: "c-1", name: "Accuracy", description: "", points: "10" }] };
    await createQuestionRubricHttpGateway().saveQuestion(draft, { id: "q-1", bankId: "bank-1", rubricId: "r-1", updatedAt: "2026-12-09T09:00:00", revisions: [] });
    const payload = catalog.questionApi.update.mock.calls[0][1];
    expect(payload).toMatchObject({ title: "Encapsulation", tags: "oop", rubricId: "r-1", rubricTitle: "Encapsulation" });
    expect(payload.rubricCriteria).toHaveLength(1);
  });
});
