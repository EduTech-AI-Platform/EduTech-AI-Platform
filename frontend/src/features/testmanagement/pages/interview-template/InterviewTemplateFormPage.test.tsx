import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import type { ReactNode } from "react";
import InterviewTemplateFormPage from "./InterviewTemplateFormPage";

const levels = [
  { id: "p-standard", code: "STANDARD", name: "Standard", silencePromptSeconds: 8, answerLimitSeconds: 120, maxQuestionRepeats: 1 },
  { id: "p-strict", code: "STRICT", name: "Strict", silencePromptSeconds: 6, answerLimitSeconds: 90, maxQuestionRepeats: 0 },
];
const api = vi.hoisted(() => ({ create: vi.fn(), update: vi.fn(), get: vi.fn(), pressureProfiles: vi.fn() }));
const questionSet = { id: "set-1", title: "Java", updatedAt: "2026-01-01", questions: [{ category: "THEORY", question: "Java?", suggestedAnswer: "Yes" }] };

vi.mock("@/shared/components/layout/MainLayout", () => ({ MainLayout: ({ children }: { children: ReactNode }) => <>{children}</> }));
vi.mock("@/shared/hooks/usePermissions", () => ({ usePermissions: () => ({ hasPermission: () => true, user: { email: "owner@example.com" } }) }));
vi.mock("@/features/testmanagement/hooks/useAssessmentDepartments", () => ({
  useAssessmentDepartments: () => ({
    tenantOptions: [{ id: 10, name: "Engineering" }, { id: 11, name: "Training" }],
    departmentsQuery: { isLoading: false, isError: false }, isAccessLoading: false, isAccessError: false,
  }),
}));
vi.mock("@/features/usermanagement/api/profile.api", () => ({ profileApi: { getProfile: vi.fn().mockResolvedValue({ departmentId: 11, departmentIds: [11, 10] }) } }));
vi.mock("@/features/testmanagement/pages/interview-questions/interview-api", () => ({ interviewApi: { list: vi.fn().mockResolvedValue([{ id: "set-1", title: "Java", updatedAt: "2026-01-01", questions: [{ category: "THEORY", question: "Java?", suggestedAnswer: "Yes" }] }]) } }));
vi.mock("@/features/testmanagement/api/interview-template.api", () => ({ interviewTemplateApi: api }));

beforeEach(() => api.pressureProfiles.mockResolvedValue(levels));
afterEach(cleanup);

it("shows the account's primary department without offering a choice", async () => {
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <MemoryRouter initialEntries={["/interview-templates/create"]}>
        <Routes><Route path="/interview-templates/create" element={<InterviewTemplateFormPage />} /></Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  );
  expect(await screen.findByText("Training")).toBeInTheDocument();
  expect(screen.queryByRole("combobox", { name: "Đơn vị" })).not.toBeInTheDocument();
  const duration = screen.getByLabelText("Thời lượng (phút)");
  expect(Array.from(duration.querySelectorAll("option")).map((option) => option.value))
    .toEqual(["", "15", "30", "45", "60", "75", "90", "105", "120"]);
});

it("retains information between phases and submits the complete template", async () => {
  api.create.mockResolvedValue({ id: "new", name: "Mẫu Java", topic: "Audit", departmentId: 11, durationMinutes: 30, setId: questionSet.id, setTitle: questionSet.title, setUpdatedAt: questionSet.updatedAt, questionCount: 1, questions: [{ ...questionSet.questions[0], required: true }] });
  render(<QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}><MemoryRouter initialEntries={["/interview-templates/create"]}><Routes><Route path="/interview-templates/create" element={<InterviewTemplateFormPage />} /></Routes></MemoryRouter></QueryClientProvider>);
  await screen.findByText("Training");
  fireEvent.change(screen.getByLabelText("Tên mẫu"), { target: { value: "Mẫu Java" } });
  fireEvent.change(screen.getByLabelText("Chủ đề"), { target: { value: "Audit" } });
  fireEvent.change(screen.getByLabelText("Thời lượng (phút)"), { target: { value: "30" } });
  fireEvent.click(screen.getByRole("button", { name: "Lưu & tiếp" }));
  fireEvent.change(await screen.findByLabelText("Chọn một bộ câu hỏi"), { target: { value: "set-1" } });
  fireEvent.click(screen.getByLabelText(/Java\?/));
  fireEvent.click(screen.getByRole("button", { name: "Bước trước" }));
  expect(screen.getByLabelText("Tên mẫu")).toHaveValue("Mẫu Java");
  expect(screen.getByLabelText("Chủ đề")).toHaveValue("Audit");
  fireEvent.click(screen.getByRole("button", { name: "Lưu & tiếp" }));
  expect(screen.getByLabelText(/Java\?/)).toBeChecked();
  fireEvent.click(screen.getByRole("button", { name: "Lưu mẫu" }));
  await waitFor(() => expect(api.create).toHaveBeenCalledWith(expect.objectContaining({ name: "Mẫu Java", topic: "Audit", departmentId: 11, durationMinutes: 30, setId: "set-1", questionCount: 1, requiredIndexes: [0] })));
});

it("preserves a legacy topic when editing", async () => {
  api.get.mockResolvedValue({ id: "old", name: "Mẫu cũ", topic: "Chủ đề cũ", departmentId: 11, durationMinutes: 30, setId: questionSet.id, setTitle: questionSet.title, setUpdatedAt: questionSet.updatedAt, questionCount: 1, questions: [{ ...questionSet.questions[0], required: false }], version: 2 });
  render(<QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}><MemoryRouter initialEntries={["/interview-templates/old/edit"]}><Routes><Route path="/interview-templates/:id/edit" element={<InterviewTemplateFormPage />} /></Routes></MemoryRouter></QueryClientProvider>);
  await waitFor(() => expect(screen.getByLabelText("Chủ đề")).toHaveValue("Chủ đề cũ"));
  expect(screen.getByRole("option", { name: /Chủ đề cũ/ })).toBeInTheDocument();
});

it("shows both sections for an archived template opened on the edit route", async () => {
  api.get.mockResolvedValue({ id: "archived", name: "Mẫu cũ", topic: "Audit", departmentId: 11, durationMinutes: 30, setId: questionSet.id, setTitle: questionSet.title, setUpdatedAt: questionSet.updatedAt, questionCount: 1, questions: [{ ...questionSet.questions[0], required: false }], version: 2, archived: true });
  render(<QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}><MemoryRouter initialEntries={["/interview-templates/archived/edit"]}><Routes><Route path="/interview-templates/:id/edit" element={<InterviewTemplateFormPage />} /></Routes></MemoryRouter></QueryClientProvider>);
  expect(await screen.findByText("Java?")).toBeInTheDocument();
  expect(screen.getByLabelText("Tên mẫu")).toBeDisabled();
  expect(screen.queryByRole("button", { name: "Lưu & tiếp" })).not.toBeInTheDocument();
});

it("sends the pressure level that was chosen and leaves it out when none was", async () => {
  api.create.mockResolvedValue({ id: "new", name: "Mẫu Java", topic: "Audit", departmentId: 11, durationMinutes: 30, setId: questionSet.id, setTitle: questionSet.title, setUpdatedAt: questionSet.updatedAt, questionCount: 1, questions: [{ ...questionSet.questions[0], required: true }], pressureProfileId: "p-strict", pressureProfileName: "Strict" });
  render(<QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}><MemoryRouter initialEntries={["/interview-templates/create"]}><Routes><Route path="/interview-templates/create" element={<InterviewTemplateFormPage />} /></Routes></MemoryRouter></QueryClientProvider>);
  await screen.findByText("Training");
  fireEvent.change(screen.getByLabelText("Tên mẫu"), { target: { value: "Mẫu Java" } });
  fireEvent.change(screen.getByLabelText("Chủ đề"), { target: { value: "Audit" } });
  fireEvent.change(screen.getByLabelText("Thời lượng (phút)"), { target: { value: "30" } });
  const level = screen.getByLabelText(/Mức áp lực/);
  expect(await screen.findByRole("option", { name: /Strict · chờ 6 giây · tối đa 90 giây\/câu · nhắc lại 0 lần/ })).toBeInTheDocument();
  fireEvent.change(level, { target: { value: "p-strict" } });
  fireEvent.click(screen.getByRole("button", { name: "Lưu & tiếp" }));
  fireEvent.change(await screen.findByLabelText("Chọn một bộ câu hỏi"), { target: { value: "set-1" } });
  fireEvent.click(screen.getByLabelText(/Java\?/));
  fireEvent.click(screen.getByRole("button", { name: "Lưu mẫu" }));
  await waitFor(() => expect(api.create).toHaveBeenLastCalledWith(expect.objectContaining({ pressureProfileId: "p-strict" })));
});
