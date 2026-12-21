import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { MemoryRouter, Route, Routes, useLocation } from "react-router-dom";
import { afterEach, expect, it, vi } from "vitest";
import QuestionBanksPage, { QuestionBanksPreviewPage } from "./QuestionBanksPage";
import { questionApi, questionBankApi, questionTagApi, questionTagGroupApi } from "@/features/testmanagement/api";

vi.mock("@/shared/hooks/usePermissions", () => ({ usePermissions: () => ({ activeRole: "ADMIN", hasPermission: () => true }) }));
vi.mock("@/shared/components/layout/MainLayout", () => ({ MainLayout: ({ children }: { children: React.ReactNode }) => <main>{children}</main> }));
vi.stubGlobal("ResizeObserver", class { observe() {} unobserve() {} disconnect() {} });
afterEach(() => { cleanup(); vi.restoreAllMocks(); });
function LocationDisplay() { const location = useLocation(); return <output data-testid="location">{location.pathname}</output>; }
function renderPage(path: string) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(<QueryClientProvider client={client}><MemoryRouter initialEntries={[path]}><LocationDisplay /><Routes>
    <Route path="/preview/question-banks" element={<QuestionBanksPreviewPage />} />
    <Route path="/preview/question-banks/:bankId" element={<QuestionBanksPreviewPage />} />
    <Route path="/preview/question-banks/:bankId/edit" element={<QuestionBanksPreviewPage />} />
  </Routes></MemoryRouter></QueryClientProvider>);
}

it("opens bank details at a separate URL and returns to the list", async () => {
  renderPage("/preview/question-banks");
  fireEvent.click(await screen.findByText("FTF_JPE_Quiz_04"));
  await screen.findByRole("heading", { name: "View Question Bank" });
  expect(screen.getByTestId("location")).toHaveTextContent("/preview/question-banks/demo-bank-1");
  expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  fireEvent.click(screen.getByRole("button", { name: "Back" }));
  await waitFor(() => expect(screen.getByTestId("location")).toHaveTextContent(/^\/preview\/question-banks$/));
  fireEvent.click(await screen.findByText("FTF_JPE_Quiz_04"));
  expect(await screen.findByRole("heading", { name: "View Question Bank" })).toBeInTheDocument();
});

it("loads bank details directly from the URL", async () => {
  renderPage("/preview/question-banks/demo-bank-1");
  await screen.findByRole("heading", { name: "View Question Bank" });
  expect(screen.getByDisplayValue("FTF_JPE_Quiz_04")).toBeInTheDocument();
  expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
});

it("loads a draft bank directly in edit mode", async () => {
  renderPage("/preview/question-banks/demo-bank-6/edit");
  await screen.findByRole("heading", { name: "Edit Question Bank" });
  expect(screen.getByDisplayValue("SQL.E1.Opt2")).toBeInTheDocument();
});

it("keeps the bank detail page open and shows AI results without saving", async () => {
  const bank = { id: "bank-1", name: "Quiz Bank", questionType: "QUIZ", status: "DRAFT", shared: true, tagIds: [] };
  const emptyPage = { content: [], items: [], totalElements: 0, totalPages: 1 };
  vi.spyOn(questionBankApi, "getById").mockResolvedValue(bank as never);
  vi.spyOn(questionBankApi, "getVisiblePage").mockResolvedValue(emptyPage as never);
  vi.spyOn(questionTagApi, "getPage").mockResolvedValue(emptyPage as never);
  vi.spyOn(questionTagGroupApi, "getPage").mockResolvedValue(emptyPage as never);
  vi.spyOn(questionApi, "getPage").mockResolvedValue(emptyPage as never);
  const generate = vi.spyOn(questionApi, "generateWithAi").mockResolvedValue([{ type: "QUIZ", quizType: "SINGLE_CHOICE", difficulty: "MEDIUM", points: 1, content: "Generated question", options: [{ content: "A", isCorrect: true }, { content: "B", isCorrect: false }] }]);
  const save = vi.spyOn(questionApi, "createBatch");
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  render(<QueryClientProvider client={client}><MemoryRouter initialEntries={["/question-banks/bank-1/edit"]}><Routes><Route path="/question-banks/:bankId/edit" element={<QuestionBanksPage />} /></Routes></MemoryRouter></QueryClientProvider>);
  await screen.findByRole("heading", { name: "Edit Question Bank" });
  const button = await screen.findByRole("button", { name: /Generate with AI/ });
  await waitFor(() => expect(button).toBeEnabled());
  fireEvent.click(button);
  fireEvent.change(screen.getByLabelText(/Subject/), { target: { value: "Java" } });
  fireEvent.click(screen.getByRole("button", { name: "Generate questions" }));
  await screen.findByRole("heading", { name: "Generated questions" });
  expect(screen.getByText("Edit Question Bank")).toBeInTheDocument();
  expect(screen.getByDisplayValue("Generated question")).toBeInTheDocument();
  expect(generate).toHaveBeenCalledOnce();
  expect(save).not.toHaveBeenCalled();
  save.mockResolvedValue([{ id: "new-1", bankId: "bank-1", type: "QUIZ", quizType: "SINGLE_CHOICE", difficulty: "MEDIUM", points: 1, content: "Generated question", options: [{ content: "A", isCorrect: true }, { content: "B", isCorrect: false }] }]);
  fireEvent.click(screen.getByRole("button", { name: "Save questions" }));
  await waitFor(() => expect(save).toHaveBeenCalledOnce());
  await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
  expect(screen.getByText("Edit Question Bank")).toBeInTheDocument();
});

it("shows a recoverable error for an unknown bank URL", async () => {
  renderPage("/preview/question-banks/missing");
  expect(await screen.findByRole("alert")).toHaveTextContent("Unable to load this Question Bank");
  fireEvent.click(screen.getByRole("button", { name: "Back to Question Banks" }));
  expect(await screen.findByText("FTF_JPE_Quiz_04")).toBeInTheDocument();
});

it("waits for refreshed bank data instead of displaying a stale cached version", async () => {
  const emptyPage = { content: [], items: [], totalElements: 0, totalPages: 1 };
  const stale = { id: "bank-1", name: "Old name", questionType: "QUIZ", status: "DRAFT", shared: true, tagIds: [] };
  let resolveBank!: (bank: typeof stale) => void;
  const loading = new Promise<typeof stale>((resolve) => { resolveBank = resolve; });
  vi.spyOn(questionBankApi, "getById").mockReturnValue(loading as never);
  vi.spyOn(questionBankApi, "getVisiblePage").mockResolvedValue(emptyPage as never);
  vi.spyOn(questionTagApi, "getPage").mockResolvedValue(emptyPage as never);
  vi.spyOn(questionTagGroupApi, "getPage").mockResolvedValue(emptyPage as never);
  vi.spyOn(questionApi, "getPage").mockResolvedValue(emptyPage as never);
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  client.setQueryData(["questionBankDetail", "bank-1", false], stale);
  render(<QueryClientProvider client={client}><MemoryRouter initialEntries={["/question-banks/bank-1/edit"]}><Routes><Route path="/question-banks/:bankId/edit" element={<QuestionBanksPage />} /></Routes></MemoryRouter></QueryClientProvider>);
  expect(screen.queryByDisplayValue("Old name")).not.toBeInTheDocument();
  resolveBank({ ...stale, name: "Updated name" });
  expect(await screen.findByDisplayValue("Updated name")).toBeInTheDocument();
});
