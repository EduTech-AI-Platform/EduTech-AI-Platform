import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { afterEach, expect, it, vi } from "vitest";
import InterviewQuestionsPage from "./InterviewQuestionsPage";
const access = vi.hoisted(() => ({ denied: new Set<string>() }));
const identity = vi.hoisted(() => ({ email: "test@example.com" }));
const api = vi.hoisted(() => ({ list: vi.fn(), generate: vi.fn(), create: vi.fn(), update: vi.fn(), remove: vi.fn(), history: vi.fn(), restore: vi.fn() }));
vi.mock("./interview-api", () => ({ interviewApi: api }));
vi.mock("@/shared/hooks/usePermissions", () => ({ usePermissions: () => ({ hasPermission: (permission: string) => !access.denied.has(permission), user: identity }) }));
vi.mock("@/shared/components/layout/MainLayout", () => ({ MainLayout: ({ children }: { children: React.ReactNode }) => <>{children}</> }));
afterEach(() => { cleanup(); vi.clearAllMocks(); access.denied.clear(); });
it("requires a JD and saves only questions approved and edited by the user", async () => {
  api.list.mockResolvedValue([]);
  api.generate.mockResolvedValue([{ category: "THEORY", question: "Question đầu", suggestedAnswer: "Gợi ý" }, { category: "THEORY", question: "Question bỏ", suggestedAnswer: "Gợi ý" }]);
  api.create.mockResolvedValue({});
  render(<QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}><InterviewQuestionsPage /></QueryClientProvider>);
  fireEvent.click(screen.getByRole("button", { name: "Generate with AI" }));
  fireEvent.click(screen.getByRole("button", { name: "Generate questions" }));
  expect(api.generate).not.toHaveBeenCalled();
  expect(screen.getByRole("alert")).toHaveTextContent("JD");
  fireEvent.change(screen.getByLabelText("JD content"), { target: { value: "JD" } });
  fireEvent.click(screen.getByRole("button", { name: "Generate questions" }));
  await waitFor(() => expect(api.generate).toHaveBeenCalledWith(expect.objectContaining({ jdText: "JD", cvText: "", focus: "JD" }), null, null));
  expect(await screen.findByDisplayValue("Question đầu")).toBeInTheDocument();
  expect(api.create).not.toHaveBeenCalled();
  fireEvent.change(screen.getByDisplayValue("Question đầu"), { target: { value: "Question đã sửa" } });
  const second = screen.getByText(/Question 2 ·/).closest("article")!;
  fireEvent.click(within(second).getByRole("button", { name: "Delete" }));
  fireEvent.change(screen.getByLabelText(/Question set name/), { target: { value: "Phỏng vấn Java" } });
  fireEvent.click(screen.getByRole("button", { name: "Save question set" }));
  await waitFor(() => expect(api.create).toHaveBeenCalledWith("Phỏng vấn Java", [{ category: "THEORY", question: "Question đã sửa", suggestedAnswer: "Gợi ý" }], expect.any(String)));
  await waitFor(() => expect(screen.queryByText("Review generated questions")).not.toBeInTheDocument());
  fireEvent.click(screen.getByRole("button", { name: "Generate with AI" }));
  expect(screen.getByLabelText("JD content")).toHaveValue("");
  expect(screen.getByLabelText("CV content")).toHaveValue("");
  expect(screen.queryByRole("button", { name: "Back to review" })).not.toBeInTheDocument();
});
it("does not show a previous account's cached sets after switching users", async () => {
  api.list.mockResolvedValueOnce([{ id: "private", title: "Bộ riêng", questions: [], updatedAt: "2026-01-01T00:00:00" }]).mockReturnValueOnce(new Promise(() => {}));
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  identity.email = "first@example.com";
  const view = render(<QueryClientProvider client={client}><InterviewQuestionsPage /></QueryClientProvider>);
  expect(await screen.findByText("Bộ riêng")).toBeInTheDocument();
  identity.email = "second@example.com";
  view.rerender(<QueryClientProvider client={client}><InterviewQuestionsPage /></QueryClientProvider>);
  expect(screen.queryByText("Bộ riêng")).not.toBeInTheDocument();
});

it("shows and restores a saved question revision", async () => {
  const saved = { id: "set-1", title: "Bộ Java", updatedAt: "2026-01-01T00:00:00", questions: [{ id: "q-1", updatedAt: "2026-01-01T00:00:00", revisionNumber: 2, category: "THEORY", question: "Hiện tại", suggestedAnswer: "Mới" }] };
  api.list.mockResolvedValue([saved]);
  api.history.mockResolvedValue([{ revisionNumber: 1, content: "Bản cũ", explanation: "Gợi ý cũ" }]);
  api.restore.mockResolvedValue({ ...saved, questions: [{ ...saved.questions[0], revisionNumber: 3, question: "Bản cũ", suggestedAnswer: "Gợi ý cũ" }] });
  vi.spyOn(window, "confirm").mockReturnValue(true);
  render(<QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}><InterviewQuestionsPage /></QueryClientProvider>);
  fireEvent.click(await screen.findByRole("button", { name: "View / Edit" }));
  fireEvent.click(screen.getByRole("button", { name: "Version history" }));
  expect(await screen.findByText("Bản cũ")).toBeInTheDocument();
  fireEvent.click(screen.getByRole("button", { name: "Restore" }));
  expect(await screen.findByDisplayValue("Bản cũ")).toBeInTheDocument();
  expect(api.restore).toHaveBeenCalledWith(saved, saved.questions[0], 1);
  vi.restoreAllMocks();
});

it("creates an interview set and questions manually without invoking AI", async () => {
  api.list.mockResolvedValue([]); api.create.mockResolvedValue({});
  render(<QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}><InterviewQuestionsPage /></QueryClientProvider>);
  fireEvent.click(screen.getByRole("button", { name: "Create manually" }));
  fireEvent.change(screen.getByLabelText(/Question set name/), { target: { value: "Java" } });
  fireEvent.change(screen.getByLabelText("Question 1"), { target: { value: "Java là gì?" } });
  fireEvent.change(screen.getByLabelText("Suggested answer 1"), { target: { value: "Ngôn ngữ lập trình" } });
  fireEvent.change(screen.getByLabelText("Difficulty for question 1"), { target: { value: "HARD" } });
  fireEvent.click(screen.getByRole("button", { name: "Save question set" }));
  await waitFor(() => expect(api.create).toHaveBeenCalledWith("Java", [expect.objectContaining({ question: "Java là gì?", difficulty: "HARD" })], expect.any(String)));
  expect(api.generate).not.toHaveBeenCalled();
});
it("adds a manual question to an existing set", async () => {
  const saved = { id: "set-1", title: "Bộ Java", updatedAt: "2026-01-01T00:00:00", questions: [{ id: "q-1", updatedAt: "2026-01-01T00:00:00", revisionNumber: 1, category: "THEORY", question: "Question cũ", suggestedAnswer: "Gợi ý" }] };
  api.list.mockResolvedValue([saved]); api.update.mockResolvedValue(saved);
  render(<QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}><InterviewQuestionsPage /></QueryClientProvider>);
  fireEvent.click(await screen.findByRole("button", { name: "View / Edit" }));
  const footer = screen.getByRole("button", { name: "Save question set" }).closest('[data-slot="dialog-footer"]')!;
  expect(within(footer).getByRole("button", { name: "Add question" })).toBeInTheDocument();
  expect(within(footer).getByRole("button", { name: "Generate with AI" })).toBeInTheDocument();
  expect(within(footer).queryByRole("button", { name: "Regenerate flagged" })).not.toBeInTheDocument();
  fireEvent.click(screen.getByRole("button", { name: "Add question" }));
  fireEvent.change(screen.getByLabelText("Question 2"), { target: { value: "Question mới" } });
  fireEvent.change(screen.getByLabelText("Suggested answer 2"), { target: { value: "Answer" } });
  fireEvent.click(screen.getByRole("button", { name: "Save question set" }));
  await waitFor(() => expect(api.update).toHaveBeenCalledWith(expect.objectContaining({ questions: [expect.objectContaining({ id: "q-1" }), expect.objectContaining({ question: "Question mới" })] })));
});

it("keeps saved questions read-only for users without update permission", async () => {
  access.denied.add("QUESTION_UPDATE");
  api.list.mockResolvedValue([{ id: "set", title: "Riêng", updatedAt: "2026-01-01T00:00:00", questions: [{ id: "q", category: "THEORY", question: "Chỉ xem", suggestedAnswer: "Gợi ý" }] }]);
  render(<QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}><InterviewQuestionsPage /></QueryClientProvider>);
  fireEvent.click(await screen.findByRole("button", { name: "View" }));
  expect(screen.getByLabelText("Question 1")).toBeDisabled();
  expect(screen.queryByRole("button", { name: "Add question" })).not.toBeInTheDocument();
  expect(screen.queryByRole("button", { name: "Save question set" })).not.toBeInTheDocument();
});

it("sets a count for each category and sends the exact distribution", async () => {
  api.list.mockResolvedValue([]);
  api.generate.mockResolvedValue([{ category: "THEORY", question: "Question", suggestedAnswer: "Gợi ý" }]);
  render(<QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}><InterviewQuestionsPage /></QueryClientProvider>);
  fireEvent.click(screen.getByRole("button", { name: "Generate with AI" }));
  fireEvent.change(screen.getByLabelText("JD content"), { target: { value: "JD" } });
  fireEvent.change(screen.getByLabelText("CV content"), { target: { value: "CV" } });
  fireEvent.change(screen.getByRole("slider", { name: "Number of Theory questions" }), { target: { value: "3" } });
  fireEvent.change(screen.getByRole("slider", { name: "Number of Thinking questions" }), { target: { value: "0" } });
  fireEvent.click(screen.getByRole("button", { name: "Generate questions" }));
  await waitFor(() => expect(api.generate).toHaveBeenCalledWith(expect.objectContaining({ count: 6, categoryCounts: { THEORY: 3, PROBLEM_SOLVING: 1, CV_PROJECTS: 1, EXPERIENCE: 1, THINKING: 0 } }), null, null));
});

it("keeps the total between zero and ten and prevents generating zero questions", async () => {
  api.list.mockResolvedValue([]);
  render(<QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}><InterviewQuestionsPage /></QueryClientProvider>);
  fireEvent.click(screen.getByRole("button", { name: "Generate with AI" }));
  for (const slider of screen.getAllByRole("slider")) fireEvent.change(slider, { target: { value: "0" } });
  expect(screen.getByRole("button", { name: "Generate questions" })).toBeDisabled();
  fireEvent.click(screen.getByRole("switch", { name: "Enable Theory questions" }));
  fireEvent.change(screen.getByRole("slider", { name: "Number of Theory questions" }), { target: { value: "10" } });
  expect(screen.getByRole("switch", { name: "Enable Experience questions" })).toBeDisabled();
  expect(screen.getByRole("slider", { name: "Number of Experience questions" })).toHaveValue("0");
  expect(screen.getByText("10/10 questions")).toBeInTheDocument();
});

it("toggles question types and excludes disabled types from generation", async () => {
  api.list.mockResolvedValue([]);
  api.generate.mockResolvedValue([{ category: "THEORY", question: "Question", suggestedAnswer: "Answer" }]);
  render(<QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}><InterviewQuestionsPage /></QueryClientProvider>);
  fireEvent.click(screen.getByRole("button", { name: "Generate with AI" }));
  fireEvent.change(screen.getByLabelText("JD content"), { target: { value: "JD" } });
  fireEvent.click(screen.getByRole("switch", { name: "Enable CV projects questions" }));
  expect(screen.getByRole("switch", { name: "Enable CV projects questions" })).not.toBeChecked();
  expect(screen.getByRole("slider", { name: "Number of CV projects questions" })).toBeDisabled();
  fireEvent.click(screen.getByRole("switch", { name: "Enable Thinking questions" }));
  fireEvent.click(screen.getByRole("switch", { name: "Enable Thinking questions" }));
  expect(screen.getByRole("slider", { name: "Number of Thinking questions" })).toHaveValue("1");
  fireEvent.click(screen.getByRole("button", { name: "Generate questions" }));
  await waitFor(() => expect(api.generate).toHaveBeenCalledWith(expect.objectContaining({
    categories: ["THEORY", "PROBLEM_SOLVING", "EXPERIENCE", "THINKING"],
    categoryCounts: { THEORY: 1, PROBLEM_SOLVING: 1, CV_PROJECTS: 0, EXPERIENCE: 1, THINKING: 1 },
    count: 4,
  }), null, null));
});

it("sends the selected output language to AI", async () => {
  api.list.mockResolvedValue([]);
  api.generate.mockResolvedValue([{ category: "THEORY", question: "Question", suggestedAnswer: "Answer" }]);
  render(<QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}><InterviewQuestionsPage /></QueryClientProvider>);
  fireEvent.click(screen.getByRole("button", { name: "Generate with AI" }));
  fireEvent.change(screen.getByLabelText("JD content"), { target: { value: "JD" } });
  expect(screen.getByLabelText("Output language")).toHaveValue("ENGLISH");
  fireEvent.change(screen.getByLabelText("Output language"), { target: { value: "VIETNAMESE" } });
  fireEvent.click(screen.getByRole("button", { name: "Generate questions" }));
  await waitFor(() => expect(api.generate).toHaveBeenCalledWith(expect.objectContaining({ outputLanguage: "VIETNAMESE" }), null, null));
});

it("shows interview sets in a searchable, paginated table", async () => {
  api.list.mockResolvedValue(Array.from({ length: 12 }, (_, index) => ({ id: `set-${index}`, title: `Bộ ${index + 1}`, updatedAt: "2026-01-01T00:00:00", questions: [] })));
  render(<QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}><InterviewQuestionsPage /></QueryClientProvider>);
  expect(await screen.findByRole("table", { name: "Interview question sets" })).toBeInTheDocument();
  expect(screen.getByText("Bộ 1")).toBeInTheDocument();
  expect(screen.queryByText("Bộ 11")).not.toBeInTheDocument();
  fireEvent.click(screen.getByRole("button", { name: "Next page" }));
  expect(screen.getByText("Bộ 11")).toBeInTheDocument();
  fireEvent.change(screen.getByRole("searchbox", { name: "Search question sets" }), { target: { value: "Bộ 2" } });
  expect(screen.getByText("Bộ 2")).toBeInTheDocument();
  expect(screen.queryByText("Bộ 11")).not.toBeInTheDocument();
  expect(screen.getByText("Page 1 of 1")).toBeInTheDocument();
});

it("saves only selected AI drafts", async () => {
  api.list.mockResolvedValue([]); api.create.mockResolvedValue({});
  api.generate.mockResolvedValue([{ category: "THEORY", question: "Keep", suggestedAnswer: "Answer" }, { category: "THINKING", question: "Skip", suggestedAnswer: "Answer" }]);
  render(<QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}><InterviewQuestionsPage /></QueryClientProvider>);
  fireEvent.click(screen.getByRole("button", { name: "Generate with AI" }));
  fireEvent.change(screen.getByLabelText("JD content"), { target: { value: "JD" } });
  fireEvent.click(screen.getByRole("button", { name: "Generate questions" }));
  await screen.findByDisplayValue("Keep");
  fireEvent.click(screen.getByLabelText("Select question 2"));
  fireEvent.change(screen.getByLabelText(/Question set name/), { target: { value: "Selected" } });
  fireEvent.click(screen.getByRole("button", { name: "Save question set" }));
  await waitFor(() => expect(api.create).toHaveBeenCalledWith("Selected", [expect.objectContaining({ question: "Keep" })], expect.any(String)));
});

it("regenerates only flagged questions independently of selection", async () => {
  api.list.mockResolvedValue([]);
  api.generate.mockResolvedValueOnce([{ category: "THEORY", question: "Original", suggestedAnswer: "A" }, { category: "THINKING", question: "Untouched", suggestedAnswer: "B" }]).mockResolvedValueOnce([{ category: "THEORY", question: "Replacement", suggestedAnswer: "C" }]);
  render(<QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}><InterviewQuestionsPage /></QueryClientProvider>);
  fireEvent.click(screen.getByRole("button", { name: "Generate with AI" }));
  fireEvent.change(screen.getByLabelText("JD content"), { target: { value: "JD" } });
  fireEvent.click(screen.getByRole("button", { name: "Generate questions" }));
  await screen.findByDisplayValue("Original");
  fireEvent.click(screen.getByLabelText("Select question 1"));
  fireEvent.click(screen.getByRole("button", { name: "Flag question 1 for regeneration" }));
  expect(screen.getByRole("button", { name: "Flag question 1 for regeneration" })).toHaveAttribute("aria-pressed", "true");
  fireEvent.click(screen.getByRole("button", { name: "Regenerate flagged" }));
  fireEvent.click(screen.getByRole("button", { name: "Generate questions" }));
  expect(await screen.findByDisplayValue("Replacement")).toBeInTheDocument();
  expect(screen.getByDisplayValue("Untouched")).toBeInTheDocument();
  expect(screen.getByLabelText("Select question 1")).not.toBeChecked();
  expect(screen.getByRole("button", { name: "Flag question 1 for regeneration" })).toHaveAttribute("aria-pressed", "false");
  expect(api.generate).toHaveBeenLastCalledWith(expect.objectContaining({ count: 1, categories: ["THEORY"] }), null, null);
});

it("adds AI questions to an existing set and saves edits", async () => {
  const saved = { id: "set-1", title: "Existing", updatedAt: "2026-01-01T00:00:00", questions: [{ id: "q-1", category: "THEORY", question: "Existing question", suggestedAnswer: "Existing answer" }] };
  api.list.mockResolvedValue([saved]); api.update.mockResolvedValue(saved);
  api.generate.mockResolvedValue([{ category: "THINKING", question: "New question", suggestedAnswer: "New answer" }, { category: "THEORY", question: "Discard", suggestedAnswer: "Answer" }]);
  render(<QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}><InterviewQuestionsPage /></QueryClientProvider>);
  fireEvent.click(await screen.findByRole("button", { name: "View / Edit" }));
  fireEvent.change(screen.getByLabelText("Question 1"), { target: { value: "Unsaved change" } });
  fireEvent.click(screen.getByRole("button", { name: "Generate with AI" }));
  fireEvent.change(screen.getByLabelText("JD content"), { target: { value: "JD" } });
  fireEvent.click(screen.getByRole("button", { name: "Generate questions" }));
  await screen.findByDisplayValue("New question");
  expect(api.update).not.toHaveBeenCalled();
  const extra = screen.getByDisplayValue("Discard").closest("article")!;
  fireEvent.click(within(extra).getByRole("button", { name: "Delete" }));
  fireEvent.click(screen.getByRole("button", { name: "Save question set" }));
  await waitFor(() => expect(api.update).toHaveBeenCalledWith(expect.objectContaining({ questions: [expect.objectContaining({ id: "q-1", question: "Unsaved change" }), expect.objectContaining({ question: "New question" })] })));
});

it("hides selection, navigation and regeneration in saved sets", async () => {
  const saved = { id: "set-1", title: "Existing", updatedAt: "2026-01-01T00:00:00", questions: [{ id: "q-1", updatedAt: "2026-01-01T00:00:00", revisionNumber: 2, category: "THEORY", question: "Original", suggestedAnswer: "A" }] };
  api.list.mockResolvedValue([saved]); api.update.mockResolvedValue(saved);
  render(<QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}><InterviewQuestionsPage /></QueryClientProvider>);
  fireEvent.click(await screen.findByRole("button", { name: "View / Edit" }));
  expect(screen.queryByLabelText("Select question 1")).not.toBeInTheDocument();
  expect(screen.queryByRole("navigation", { name: "Question navigation" })).not.toBeInTheDocument();
  expect(screen.queryByRole("button", { name: "Flag question 1 for regeneration" })).not.toBeInTheDocument();
  expect(screen.queryByRole("button", { name: "Regenerate flagged" })).not.toBeInTheDocument();
  fireEvent.change(screen.getByLabelText("Question 1"), { target: { value: "Edited version" } });
  fireEvent.click(screen.getByRole("button", { name: "Save question set" }));
  await waitFor(() => expect(api.update).toHaveBeenCalledWith(expect.objectContaining({ questions: [expect.objectContaining({ id: "q-1", updatedAt: saved.questions[0].updatedAt, question: "Edited version" })] })));
});

it("navigates directly to numbered questions and reflects their selection", async () => {
  api.list.mockResolvedValue([]);
  api.generate.mockResolvedValue([{ category: "THEORY", question: "First question", suggestedAnswer: "A" }, { category: "THINKING", question: "Second question", suggestedAnswer: "B" }]);
  const scrollIntoView = vi.fn();
  const original = HTMLElement.prototype.scrollIntoView;
  HTMLElement.prototype.scrollIntoView = scrollIntoView;
  try {
    render(<QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}><InterviewQuestionsPage /></QueryClientProvider>);
    fireEvent.click(screen.getByRole("button", { name: "Generate with AI" }));
    fireEvent.change(screen.getByLabelText("JD content"), { target: { value: "JD" } });
    fireEvent.click(screen.getByRole("button", { name: "Generate questions" }));
    await screen.findByDisplayValue("First question");
    const second = screen.getByRole("button", { name: "Go to question 2 (selected)" });
    fireEvent.click(second);
    expect(scrollIntoView).toHaveBeenCalledWith({ behavior: "smooth", block: "start" });
    expect(second).toHaveAttribute("aria-current", "location");
    expect(screen.getByLabelText("Select question 2")).toBeChecked();
    expect(second).toHaveClass("bg-blue-600");
    fireEvent.click(screen.getByLabelText("Select question 2"));
    const unselected = screen.getByRole("button", { name: "Go to question 2 (not selected)" });
    fireEvent.click(unselected);
    expect(screen.getByLabelText("Select question 2")).not.toBeChecked();
    expect(unselected).not.toHaveClass("bg-blue-600");
  } finally {
    HTMLElement.prototype.scrollIntoView = original;
  }
});

it("keeps flags on the correct question after deleting another question", async () => {
  api.list.mockResolvedValue([]);
  api.generate.mockResolvedValue([{ category: "THEORY", question: "First", suggestedAnswer: "A" }, { category: "THINKING", question: "Flagged item", suggestedAnswer: "B" }]);
  render(<QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}><InterviewQuestionsPage /></QueryClientProvider>);
  fireEvent.click(screen.getByRole("button", { name: "Generate with AI" }));
  fireEvent.change(screen.getByLabelText("JD content"), { target: { value: "JD" } });
  fireEvent.click(screen.getByRole("button", { name: "Generate questions" }));
  await screen.findByDisplayValue("First");
  fireEvent.click(screen.getByRole("button", { name: "Flag question 2 for regeneration" }));
  const first = screen.getByDisplayValue("First").closest("article")!;
  fireEvent.click(within(first).getByRole("button", { name: "Delete" }));
  expect(screen.getByDisplayValue("Flagged item")).toBeInTheDocument();
  expect(screen.getByRole("button", { name: "Flag question 1 for regeneration" })).toHaveAttribute("aria-pressed", "true");
  expect(screen.getByRole("button", { name: "Regenerate flagged" })).toBeEnabled();
});
