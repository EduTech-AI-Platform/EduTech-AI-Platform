import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import AuditCoursePage from "./AuditCoursePage";

const mocks = vi.hoisted(() => ({ courses: vi.fn(), detail: vi.fn(), list: vi.fn(), generate: vi.fn(), create: vi.fn(), update: vi.fn(), remove: vi.fn(), denied: new Set<string>() }));
vi.mock("@/features/coursemanagement/api", () => ({ onlineCourseApi: { getStudioCourses: mocks.courses, getStudioCourseDetail: mocks.detail } }));
vi.mock("./audit-api", () => ({ auditApi: { list: mocks.list, generate: mocks.generate, create: mocks.create, update: mocks.update, remove: mocks.remove } }));
vi.mock("@/shared/hooks/usePermissions", () => ({ usePermissions: () => ({ user: { email: "admin@example.com" }, hasPermission: (permission: string) => !mocks.denied.has(permission) }) }));
vi.mock("@/shared/components/layout/MainLayout", () => ({ MainLayout: ({ children }: { children: React.ReactNode }) => <>{children}</> }));

beforeEach(() => {
  mocks.courses.mockResolvedValue([{ id: "4", title: "Java Foundations" }]);
  mocks.detail.mockResolvedValue({ id: "4", modules: [
    { id: "m1", title: "Basics", lessons: [{ id: "l1", title: "Types", summary: "Java types" }] },
    { id: "m2", title: "Objects", lessons: [{ id: "l2", title: "Classes", summary: "Java objects" }] },
  ] });
  mocks.list.mockResolvedValue([]);
  mocks.generate.mockResolvedValue([{ question: "What is a class?", suggestedAnswer: "A template for objects", difficulty: "MEDIUM", sources: [{ moduleId: "m1", moduleTitle: "Basics", lessonId: "l1", lessonTitle: "Types" }] }]);
  mocks.create.mockResolvedValue({});
});
afterEach(() => { cleanup(); vi.clearAllMocks(); mocks.denied.clear(); });

function renderPage() {
  render(<QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}><AuditCoursePage /></QueryClientProvider>);
}

async function generate() {
  await screen.findByRole("option", { name: "Java Foundations" });
  fireEvent.change(screen.getByLabelText("Online course"), { target: { value: "4" } });
  fireEvent.click(await screen.findByRole("checkbox", { name: /Basics/ }));
  fireEvent.click(screen.getByRole("checkbox", { name: /Objects/ }));
  fireEvent.click(screen.getByRole("button", { name: "Generate questions" }));
  await screen.findByDisplayValue("What is a class?");
}

it("generates open questions with suggested answers and saves only reviewed edits", async () => {
  renderPage(); await generate();
  expect(mocks.generate).toHaveBeenCalledWith({ courseId: "4", moduleIds: ["m1", "m2"], count: 3, difficulty: "MEDIUM", outputLanguage: "VIETNAMESE" });
  expect(screen.getByText(/Basics.*Types/)).toBeInTheDocument();
  expect(mocks.create).not.toHaveBeenCalled();
  expect(screen.getByLabelText("Online course")).toBeDisabled();
  fireEvent.change(screen.getByLabelText("Question 1"), { target: { value: "Explain a class" } });
  fireEvent.click(screen.getByRole("button", { name: "Save Audit set" }));
  await waitFor(() => expect(mocks.create).toHaveBeenCalledWith(expect.objectContaining({ courseId: "4", questions: [expect.objectContaining({ question: "Explain a class", suggestedAnswer: "A template for objects" })] })));
  expect(await screen.findByRole("status")).toHaveTextContent("Audit set saved");
});

it("keeps questions when saving fails", async () => {
  mocks.create.mockRejectedValue(new Error("offline")); renderPage(); await generate();
  fireEvent.click(screen.getByRole("button", { name: "Save Audit set" }));
  expect(await screen.findByRole("alert")).toHaveTextContent("changes remain available");
  expect(screen.getByDisplayValue("What is a class?")).toBeInTheDocument();
});

it("allows reading sets without showing generation when creation permission is missing", async () => {
  mocks.denied.add("QUESTION_CREATE"); renderPage();
  expect(await screen.findByText("No Audit sets yet.")).toBeInTheDocument();
  expect(screen.queryByRole("button", { name: "Generate questions" })).not.toBeInTheDocument();
  expect(mocks.courses).not.toHaveBeenCalled();
});

it("lets the reviewer change lesson sources before saving", async () => {
  renderPage(); await generate();
  fireEvent.click(screen.getByRole("checkbox", { name: "Use Types (Basics) as source for question 1" }));
  fireEvent.click(screen.getByRole("checkbox", { name: "Use Classes (Objects) as source for question 1" }));
  fireEvent.click(screen.getByRole("button", { name: "Save Audit set" }));
  await waitFor(() => expect(mocks.create).toHaveBeenCalledWith(expect.objectContaining({ questions: [expect.objectContaining({
    sources: [{ moduleId: "m2", moduleTitle: "Objects", lessonId: "l2", lessonTitle: "Classes" }],
  })] })));
});

it("shows legacy sets without inventing sources", async () => {
  mocks.list.mockResolvedValue([{ id: "old", courseId: "4", courseTitle: "Java", title: "Old set", version: 0,
    questions: [{ question: "Old question", suggestedAnswer: "Old answer", difficulty: "EASY" }] }]);
  renderPage();
  fireEvent.click(await screen.findByRole("button", { name: "View / Edit" }));
  expect(screen.getByText("Chưa có nguồn")).toBeInTheDocument();
  fireEvent.click(screen.getByRole("button", { name: "Save Audit set" }));
  await waitFor(() => expect(mocks.update).toHaveBeenCalledWith(expect.objectContaining({ questions: [expect.objectContaining({ sources: [] })] })));
});

it("requires an eligible module and clears selection when the course changes", async () => {
  mocks.courses.mockResolvedValue([{ id: "4", title: "Java Foundations" }, { id: "5", title: "Empty course" }]);
  mocks.detail.mockImplementation(async (id: string) => id === "5" ? { id, modules: [{ id: "empty", title: "Empty", lessons: [{ id: "l", title: "No text", summary: "", transcript: [{ timestamp: "00:00", text: "" }], slides: [{ id: "slide-1", title: "", bullets: [] }] }] }] } :
    { id, modules: [{ id: "m1", title: "Basics", lessons: [{ id: "l1", title: "Types", summary: "Types" }] }] });
  renderPage(); await screen.findByRole("option", { name: "Java Foundations" });
  fireEvent.change(screen.getByLabelText("Online course"), { target: { value: "4" } });
  fireEvent.click(await screen.findByRole("checkbox", { name: /Basics/ }));
  expect(screen.getByRole("button", { name: "Generate questions" })).toBeEnabled();
  fireEvent.change(screen.getByLabelText("Online course"), { target: { value: "5" } });
  expect(await screen.findByText("No modules contain learning content.")).toBeInTheDocument();
  expect(screen.getByRole("checkbox", { name: /Empty/ })).toBeDisabled();
  expect(screen.getByRole("button", { name: "Generate questions" })).toBeDisabled();
  expect(screen.queryByRole("checkbox", { name: /Basics/ })).not.toBeInTheDocument();
});

it("does not show a previous course's modules when its request resolves late", async () => {
  let resolveOld!: (value: unknown) => void;
  const oldDetail = new Promise((resolve) => { resolveOld = resolve; });
  mocks.courses.mockResolvedValue([{ id: "4", title: "First" }, { id: "5", title: "Second" }]);
  mocks.detail.mockImplementation((id: string) => id === "4" ? oldDetail : Promise.resolve({ id, modules: [
    { id: "m2", title: "New module", lessons: [{ id: "l2", title: "New lesson", summary: "New content" }] },
  ] }));
  renderPage(); await screen.findByRole("option", { name: "First" });
  fireEvent.change(screen.getByLabelText("Online course"), { target: { value: "4" } });
  fireEvent.change(screen.getByLabelText("Online course"), { target: { value: "5" } });
  expect(await screen.findByRole("checkbox", { name: /New module/ })).toBeInTheDocument();
  resolveOld({ id: "4", modules: [{ id: "m1", title: "Old module", lessons: [{ id: "l1", title: "Old lesson", summary: "Old content" }] }] });
  await waitFor(() => expect(screen.queryByRole("checkbox", { name: /Old module/ })).not.toBeInTheDocument());
  expect(screen.getByRole("checkbox", { name: /New module/ })).toBeInTheDocument();
});

it("creates an Audit set manually, requires lesson sources, and allows adding questions with difficulty", async () => {
  renderPage();
  await screen.findByRole("option", { name: "Java Foundations" });
  expect(screen.getByRole("button", { name: "Create manually" })).toBeDisabled();
  fireEvent.change(screen.getByLabelText("Online course"), { target: { value: "4" } });
  const manualButton = await screen.findByRole("button", { name: "Create manually" });
  await waitFor(() => expect(manualButton).toBeEnabled());
  fireEvent.click(manualButton);

  expect(mocks.generate).not.toHaveBeenCalled();
  fireEvent.change(screen.getByLabelText("Question 1"), { target: { value: "What is a primitive type?" } });
  fireEvent.change(screen.getByLabelText("Suggested answer 1"), { target: { value: "Basic built-in value types" } });
  fireEvent.change(screen.getByLabelText("Difficulty 1"), { target: { value: "HARD" } });
  fireEvent.click(screen.getByRole("button", { name: "Save Audit set" }));
  expect(await screen.findByRole("alert")).toHaveTextContent("lesson sources");
  expect(mocks.create).not.toHaveBeenCalled();

  fireEvent.click(screen.getByRole("checkbox", { name: "Use Types (Basics) as source for question 1" }));
  fireEvent.click(screen.getByRole("button", { name: "Add question" }));
  fireEvent.change(screen.getByLabelText("Question 2"), { target: { value: "What is a class?" } });
  fireEvent.change(screen.getByLabelText("Suggested answer 2"), { target: { value: "A blueprint for objects" } });
  fireEvent.click(screen.getByRole("checkbox", { name: "Use Classes (Objects) as source for question 2" }));
  fireEvent.click(screen.getByRole("button", { name: "Save Audit set" }));

  await waitFor(() => expect(mocks.create).toHaveBeenCalledWith(expect.objectContaining({
    courseId: "4",
    questions: [
      {
        question: "What is a primitive type?",
        suggestedAnswer: "Basic built-in value types",
        difficulty: "HARD",
        sources: [{ moduleId: "m1", moduleTitle: "Basics", lessonId: "l1", lessonTitle: "Types" }],
      },
      {
        question: "What is a class?",
        suggestedAnswer: "A blueprint for objects",
        difficulty: "MEDIUM",
        sources: [{ moduleId: "m2", moduleTitle: "Objects", lessonId: "l2", lessonTitle: "Classes" }],
      },
    ],
  })));
});

it("requires a lesson source for newly added questions even when editing a legacy set", async () => {
  mocks.list.mockResolvedValue([{ id: "old", courseId: "4", courseTitle: "Java", title: "Old set", version: 0,
    questions: [{ question: "Old question", suggestedAnswer: "Old answer", difficulty: "EASY" }] }]);
  renderPage();
  fireEvent.click(await screen.findByRole("button", { name: "View / Edit" }));
  await screen.findByRole("checkbox", { name: "Use Classes (Objects) as source for question 1" });
  fireEvent.click(screen.getByRole("button", { name: "Add question" }));
  fireEvent.change(screen.getByLabelText("Question 2"), { target: { value: "New manual question" } });
  fireEvent.change(screen.getByLabelText("Suggested answer 2"), { target: { value: "New answer" } });
  fireEvent.click(screen.getByRole("button", { name: "Save Audit set" }));
  expect(await screen.findByRole("alert")).toHaveTextContent("lesson sources");
  expect(mocks.update).not.toHaveBeenCalled();

  fireEvent.click(screen.getByRole("checkbox", { name: "Use Classes (Objects) as source for question 2" }));
  fireEvent.click(screen.getByRole("button", { name: "Save Audit set" }));
  await waitFor(() => expect(mocks.update).toHaveBeenCalledWith(expect.objectContaining({
    questions: [
      expect.objectContaining({ question: "Old question", sources: [] }),
      expect.objectContaining({
        question: "New manual question",
        sources: [{ moduleId: "m2", moduleTitle: "Objects", lessonId: "l2", lessonTitle: "Classes" }],
      }),
    ],
  })));
});

it("allows refining generation to specific lessons and updates content budget", async () => {
  mocks.detail.mockResolvedValue({ id: "4", modules: [
    { id: "m1", title: "Basics", lessons: [
      { id: "l1", title: "Types", summary: "Java types" },
      { id: "l2", title: "Variables", summary: "Local variables" },
    ] },
  ] });
  renderPage();
  await screen.findByRole("option", { name: "Java Foundations" });
  fireEvent.change(screen.getByLabelText("Online course"), { target: { value: "4" } });
  fireEvent.click(await screen.findByRole("checkbox", { name: /Basics/ }));
  expect(screen.getByText(/Selected content: ~25 \/ 12,000 chars/)).toBeInTheDocument();

  fireEvent.click(screen.getByRole("checkbox", { name: "Types" }));
  expect(screen.getByText(/Selected content: ~10 \/ 12,000 chars/)).toBeInTheDocument();
  fireEvent.click(screen.getByRole("button", { name: "Generate questions" }));
  await screen.findByDisplayValue("What is a class?");
  expect(mocks.generate).toHaveBeenCalledWith({
    courseId: "4",
    moduleIds: ["m1"],
    lessonIds: ["l1"],
    count: 3,
    difficulty: "MEDIUM",
    outputLanguage: "VIETNAMESE",
  });
});
