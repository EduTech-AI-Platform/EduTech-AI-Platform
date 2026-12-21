import { auditApi } from "../audit-course/audit-api";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import type { ReactNode } from "react";
import InterviewTemplateFormPage from "./InterviewTemplateFormPage";

vi.mock("../audit-course/audit-api", () => ({ auditApi: { list: vi.fn(), suggestOutcomes: vi.fn() } }));

const levels = [
  { id: "p-standard", code: "STANDARD", name: "Standard", silencePromptSeconds: 8, answerLimitSeconds: 120, maxQuestionRepeats: 1 },
  { id: "p-strict", code: "STRICT", name: "Strict", silencePromptSeconds: 6, answerLimitSeconds: 90, maxQuestionRepeats: 0 },
];
const api = vi.hoisted(() => ({ create: vi.fn(), update: vi.fn(), get: vi.fn(), pressureProfiles: vi.fn(), estimateCredit: vi.fn() }));
const questionSet = { id: "set-1", title: "Java", updatedAt: "2026-01-01", questions: [{ category: "THEORY", question: "Java?", suggestedAnswer: "Yes" }] };

vi.mock("@/features/interviewmanagement/hooks/useInterviewQueries", () => ({
  useInterviewRubricOptions: () => ({
    data: [{ id: "r1", title: "Java Backend", criteriaCount: 5, version: 4, targetLevel: "FRESHER" },
           { id: "r2", title: "Mixed", criteriaCount: 2, version: 1, targetLevel: null },
           { id: "r3", title: "Senior", criteriaCount: 4, version: 2, targetLevel: "SENIOR" }],
  }),
}));
vi.mock("@/shared/components/layout/MainLayout", () => ({ MainLayout: ({ children }: { children: ReactNode }) => <>{children}</> }));
vi.mock("@/shared/hooks/usePermissions", () => ({ usePermissions: () => ({ hasPermission: () => true, user: { email: "owner@example.com" } }) }));
vi.mock("@/features/testmanagement/hooks/useAssessmentDepartments", () => ({
  useAssessmentDepartments: () => ({
    tenantOptions: [{ id: 10, name: "Engineering" }, { id: 11, name: "Training" }],
    departmentsQuery: { isLoading: false, isError: false }, isAccessLoading: false, isAccessError: false,
  }),
}));
vi.mock("@/features/usermanagement/api/profile.api", () => ({ profileApi: { getProfile: vi.fn().mockResolvedValue({ departmentId: 11, departmentIds: [11, 10] }) } }));
vi.mock("@/features/testmanagement/pages/interview-questions/interview-api", () => ({ interviewApi: { list: vi.fn().mockResolvedValue([{ id: "set-1", title: "Java", updatedAt: "2026-01-01", questions: [{ category: "THEORY", question: "Java?", suggestedAnswer: "Yes" }, { category: "THEORY", question: "OOP?", suggestedAnswer: "Yes" }, { category: "THEORY", question: "SQL?", suggestedAnswer: "Yes" }] }]) } }));
vi.mock("@/features/testmanagement/api/interview-template.api", () => ({ interviewTemplateApi: api }));

beforeEach(() => { sessionStorage.clear(); sessionStorage.setItem("email", "owner@example.com"); api.pressureProfiles.mockResolvedValue(levels); api.estimateCredit.mockResolvedValue({ reservedUsd: 0 }); });
afterEach(() => { cleanup(); sessionStorage.clear(); });

it("restores a template draft after leaving and returning", async () => {
  const renderCreate = () => render(<QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}><MemoryRouter initialEntries={["/interview-templates/create"]}><Routes><Route path="/interview-templates/create" element={<InterviewTemplateFormPage />} /></Routes></MemoryRouter></QueryClientProvider>);
  renderCreate();
  await screen.findByText("Training");
  fireEvent.change(screen.getByLabelText("Template name"), { target: { value: "Mẫu Java" } });
  fireEvent.change(screen.getByLabelText("Interview purpose"), { target: { value: "MOCK_INTERVIEW" } });
  fireEvent.change(screen.getByLabelText("Topic"), { target: { value: "Audit" } });
  fireEvent.change(screen.getByLabelText("Duration (minutes)"), { target: { value: "30" } });
  fireEvent.click(screen.getByRole("button", { name: "Continue" }));
  fireEvent.change(await screen.findByLabelText("Question set"), { target: { value: "set-1" } });
  fireEvent.change(screen.getByLabelText("Guide question count"), { target: { value: "2" } });
  cleanup(); renderCreate();
  expect(await screen.findByLabelText("Guide question count")).toHaveValue(2);
  fireEvent.click(screen.getByRole("button", { name: "Previous" }));
  expect(screen.getByLabelText("Interview purpose")).toHaveValue("MOCK_INTERVIEW");
  expect(screen.getByLabelText("Template name")).toHaveValue("Mẫu Java");
});

it("locks a draft if template creation was interrupted", async () => {
  api.create.mockImplementationOnce(() => new Promise(() => {}));
  const renderCreate = () => render(<QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}><MemoryRouter initialEntries={["/interview-templates/create"]}><Routes><Route path="/interview-templates/create" element={<InterviewTemplateFormPage />} /></Routes></MemoryRouter></QueryClientProvider>);
  renderCreate();
  await screen.findByText("Training");
  fireEvent.change(screen.getByLabelText("Template name"), { target: { value: "Mẫu Java" } });
  fireEvent.change(screen.getByLabelText("Topic"), { target: { value: "Audit" } });
  fireEvent.change(screen.getByLabelText("Duration (minutes)"), { target: { value: "30" } });
  fireEvent.click(screen.getByRole("button", { name: "Continue" }));
  fireEvent.change(await screen.findByLabelText("Question set"), { target: { value: "set-1" } });
  fireEvent.change(screen.getByLabelText("Guide question count"), { target: { value: "1" } });
  fireEvent.click(screen.getByRole("button", { name: "Save template" }));
  await waitFor(() => expect(api.create).toHaveBeenCalled());
  cleanup(); renderCreate();
  expect(await screen.findByRole("alert")).toHaveTextContent("Template creation could not be confirmed");
  expect(screen.getByRole("button", { name: "Save template" })).toBeDisabled();
});

it("shows the account's primary department without offering a choice", async () => {
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <MemoryRouter initialEntries={["/interview-templates/create"]}>
        <Routes><Route path="/interview-templates/create" element={<InterviewTemplateFormPage />} /></Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  );
  expect(await screen.findByText("Training")).toBeInTheDocument();
  expect(screen.queryByRole("combobox", { name: "Department" })).not.toBeInTheDocument();
  const duration = screen.getByLabelText("Duration (minutes)");
  expect(Array.from(duration.querySelectorAll("option")).map((option) => option.value))
    .toEqual(["", "5", "15", "30", "45", "60", "75", "90", "105", "120"]);
});

it("retains information between phases and submits the complete template", async () => {
  api.create.mockResolvedValue({ id: "new", name: "Mẫu Java", topic: "Audit", departmentId: 11, durationMinutes: 30, setId: questionSet.id, setTitle: questionSet.title, setUpdatedAt: questionSet.updatedAt, questionCount: 1, questions: [{ ...questionSet.questions[0], required: true }] });
  render(<QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}><MemoryRouter initialEntries={["/interview-templates/create"]}><Routes><Route path="/interview-templates/create" element={<InterviewTemplateFormPage />} /></Routes></MemoryRouter></QueryClientProvider>);
  await screen.findByText("Training");
  fireEvent.change(screen.getByLabelText("Interview rubric"), { target: { value: "r1" } });
  fireEvent.change(screen.getByLabelText("Template name"), { target: { value: "Mẫu Java" } });
  fireEvent.change(screen.getByLabelText("Topic"), { target: { value: "Audit" } });
  fireEvent.change(screen.getByLabelText("Duration (minutes)"), { target: { value: "30" } });
  fireEvent.click(screen.getByRole("button", { name: "Continue" }));
  fireEvent.change(await screen.findByLabelText("Question set"), { target: { value: "set-1" } });
  expect(screen.getByLabelText("Guide question count")).toHaveValue(null);
  fireEvent.change(screen.getByLabelText("Guide question count"), { target: { value: "2" } });
  fireEvent.click(screen.getByLabelText(/Java\?/));
  fireEvent.click(screen.getByRole("button", { name: "Previous" }));
  expect(screen.getByLabelText("Template name")).toHaveValue("Mẫu Java");
  expect(screen.getByLabelText("Topic")).toHaveValue("Audit");
  fireEvent.click(screen.getByRole("button", { name: "Continue" }));
  expect(screen.getByLabelText(/Java\?/)).toBeChecked();
  fireEvent.click(screen.getByRole("button", { name: "Save template" }));
  await waitFor(() => expect(api.create).toHaveBeenCalledWith(expect.objectContaining({ name: "Mẫu Java", topic: "Audit", departmentId: 11, purpose: "TECHNICAL_INTERVIEW", durationMinutes: 30, setId: "set-1", questionCount: 2, requiredIndexes: [0], rubricId: "r1", targetLevel: "FRESHER", recordingPolicyId: null })));
  await waitFor(() => expect(sessionStorage.getItem("interview-draft:v1:owner@example.com:template-create")).toBeNull());
});

it("preserves a legacy topic when editing", async () => {
  api.get.mockResolvedValue({ id: "old", name: "Mẫu cũ", topic: "Topic cũ", departmentId: 11, durationMinutes: 30, setId: questionSet.id, setTitle: questionSet.title, setUpdatedAt: questionSet.updatedAt, questionCount: 1, questions: [{ ...questionSet.questions[0], required: false }], version: 2 });
  render(<QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}><MemoryRouter initialEntries={["/interview-templates/old/edit"]}><Routes><Route path="/interview-templates/:id/edit" element={<InterviewTemplateFormPage />} /></Routes></MemoryRouter></QueryClientProvider>);
  await waitFor(() => expect(screen.getByLabelText("Topic")).toHaveValue("Topic cũ"));
  fireEvent.change(screen.getByLabelText("Topic"), { target: { value: "Spring Data" } });
  expect(screen.getByLabelText("Topic")).toHaveValue("Spring Data");
});

it("shows both sections for an archived template opened on the edit route", async () => {
  api.get.mockResolvedValue({ id: "archived", name: "Mẫu cũ", topic: "Audit", departmentId: 11, durationMinutes: 30, setId: questionSet.id, setTitle: questionSet.title, setUpdatedAt: questionSet.updatedAt, questionCount: 1, questions: [{ ...questionSet.questions[0], required: false }], version: 2, archived: true });
  render(<QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}><MemoryRouter initialEntries={["/interview-templates/archived/edit"]}><Routes><Route path="/interview-templates/:id/edit" element={<InterviewTemplateFormPage />} /></Routes></MemoryRouter></QueryClientProvider>);
  expect(await screen.findByText("Java?")).toBeInTheDocument();
  expect(screen.getByLabelText("Template name")).toBeDisabled();
  expect(screen.queryByRole("button", { name: "Continue" })).not.toBeInTheDocument();
});

it("sends the pressure level that was chosen and leaves it out when none was", async () => {
  api.create.mockResolvedValue({ id: "new", name: "Mẫu Java", topic: "Audit", departmentId: 11, durationMinutes: 30, setId: questionSet.id, setTitle: questionSet.title, setUpdatedAt: questionSet.updatedAt, questionCount: 1, questions: [{ ...questionSet.questions[0], required: true }], pressureProfileId: "p-strict", pressureProfileName: "Strict" });
  render(<QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}><MemoryRouter initialEntries={["/interview-templates/create"]}><Routes><Route path="/interview-templates/create" element={<InterviewTemplateFormPage />} /></Routes></MemoryRouter></QueryClientProvider>);
  await screen.findByText("Training");
  fireEvent.change(screen.getByLabelText("Template name"), { target: { value: "Mẫu Java" } });
  fireEvent.change(screen.getByLabelText("Topic"), { target: { value: "Audit" } });
  fireEvent.change(screen.getByLabelText("Duration (minutes)"), { target: { value: "30" } });
  const level = screen.getByLabelText("Interviewer style");
  expect(await screen.findByRole("option", { name: "Strict" })).toBeInTheDocument();
  fireEvent.change(screen.getByLabelText("Interview purpose"), { target: { value: "MOCK_INTERVIEW" } });
  fireEvent.change(level, { target: { value: "p-strict" } });
  expect(screen.getByText(/technical lead challenges/)).toBeInTheDocument();
  expect(screen.getByText(/90s per answer/)).toBeInTheDocument();
  fireEvent.click(screen.getByRole("button", { name: "Continue" }));
  fireEvent.change(await screen.findByLabelText("Question set"), { target: { value: "set-1" } });
  fireEvent.change(screen.getByLabelText("Guide question count"), { target: { value: "1" } });
  fireEvent.click(screen.getByLabelText(/Java\?/));
  fireEvent.click(screen.getByRole("button", { name: "Save template" }));
  await waitFor(() => expect(api.create).toHaveBeenLastCalledWith(expect.objectContaining({ purpose: "MOCK_INTERVIEW", interviewMode: "COACHING", pressureProfileId: "p-strict" })));
});

it("sends the main language and the other languages the candidate may answer in, in that order", async () => {
  api.create.mockResolvedValue({ id: "new", name: "Mẫu Java", topic: "Audit", departmentId: 11, durationMinutes: 30, setId: questionSet.id, setTitle: questionSet.title, setUpdatedAt: questionSet.updatedAt, questionCount: 1, questions: [{ ...questionSet.questions[0], required: true }], languages: "ja,vi,en" });
  render(<QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}><MemoryRouter initialEntries={["/interview-templates/create"]}><Routes><Route path="/interview-templates/create" element={<InterviewTemplateFormPage />} /></Routes></MemoryRouter></QueryClientProvider>);
  await screen.findByText("Training");
  fireEvent.change(screen.getByLabelText("Template name"), { target: { value: "Mẫu Java" } });
  fireEvent.change(screen.getByLabelText("Topic"), { target: { value: "Audit" } });
  fireEvent.change(screen.getByLabelText("Duration (minutes)"), { target: { value: "30" } });
  expect(screen.getByLabelText("Primary language")).toHaveValue("vi");
  fireEvent.change(screen.getByLabelText("Primary language"), { target: { value: "ja" } });
  fireEvent.click(screen.getByLabelText("English"));
  fireEvent.click(screen.getByLabelText("Vietnamese"));
  fireEvent.click(screen.getByRole("button", { name: "Continue" }));
  fireEvent.change(await screen.findByLabelText("Question set"), { target: { value: "set-1" } });
  fireEvent.change(screen.getByLabelText("Guide question count"), { target: { value: "1" } });
  fireEvent.click(screen.getByLabelText(/Java\?/));
  fireEvent.click(screen.getByRole("button", { name: "Save template" }));
  await waitFor(() => expect(api.create).toHaveBeenLastCalledWith(expect.objectContaining({ languages: "ja,vi,en" })));
});


it("saves provider selections and displays the server reservation estimate", async () => {
  api.create.mockResolvedValue({ id: "new", name: "Java", topic: "Audit", departmentId: 11, durationMinutes: 30, setId: questionSet.id, setTitle: questionSet.title, setUpdatedAt: questionSet.updatedAt, questionCount: 1, questions: [{ ...questionSet.questions[0], required: false }], voiceProvider: "ELEVENLABS", avatarProvider: "AUDIO_ORB" });
  api.estimateCredit.mockResolvedValue({ reservedUsd: 1.25 });
  render(<QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}><MemoryRouter initialEntries={["/interview-templates/create"]}><Routes><Route path="/interview-templates/create" element={<InterviewTemplateFormPage />} /></Routes></MemoryRouter></QueryClientProvider>);
  await screen.findByText("Training");
  expect(screen.getByLabelText("Voice")).toHaveValue("GEMINI");
  expect(screen.queryByLabelText("Avatar")).not.toBeInTheDocument();
  expect(screen.queryByRole("option", { name: /talkinghead/i })).not.toBeInTheDocument();
  fireEvent.change(screen.getByLabelText("Voice"), { target: { value: "ELEVENLABS" } });
  fireEvent.change(screen.getByLabelText("Template name"), { target: { value: "Java" } });
  fireEvent.change(screen.getByLabelText("Topic"), { target: { value: "Audit" } });
  fireEvent.change(screen.getByLabelText("Duration (minutes)"), { target: { value: "30" } });
  fireEvent.click(screen.getByRole("button", { name: "Continue" }));
  fireEvent.change(await screen.findByLabelText("Question set"), { target: { value: "set-1" } });
  fireEvent.change(screen.getByLabelText("Guide question count"), { target: { value: "1" } });
  expect(await screen.findByText(/Estimated credit reservation.*\$1.25/)).toBeInTheDocument();
  await waitFor(() => expect(api.estimateCredit).toHaveBeenCalledWith({ questionCount: 1, durationMinutes: 30, voiceProvider: "ELEVENLABS", avatarProvider: "AUDIO_ORB" }));
  fireEvent.click(screen.getByRole("button", { name: "Save template" }));
  await waitFor(() => expect(api.create).toHaveBeenLastCalledWith(expect.objectContaining({ voiceProvider: "ELEVENLABS", avatarProvider: "AUDIO_ORB" })));
});

it("requires explicit approval after editing suggestions for a five-minute course audit", async () => {
  api.create.mockClear().mockImplementationOnce(() => new Promise(() => {}));
  vi.mocked(auditApi.list).mockResolvedValue([{
    id: "audit-1", title: "Final", courseId: "c1", courseTitle: "Java", updatedAt: "2026-01-01", version: 1,
    questions: [{ question: "Why use a Set?", suggestedAnswer: "Unique elements", difficulty: "EASY",
      sources: [{ moduleId: "m1", moduleTitle: "Collections", lessonId: "s", lessonTitle: "Sets" }] }],
  }]);
  vi.mocked(auditApi.suggestOutcomes).mockResolvedValue([{ moduleId: "m1", description: "Choose a Set", bloomLevel: "APPLY", weight: 100 }]);
  render(<QueryClientProvider client={new QueryClient()}><MemoryRouter initialEntries={["/interview-templates/create"]}><Routes><Route path="/interview-templates/create" element={<InterviewTemplateFormPage />} /></Routes></MemoryRouter></QueryClientProvider>);
  await screen.findByText("Training");
  fireEvent.change(screen.getByLabelText("Interview rubric"), { target: { value: "r1" } });
  fireEvent.change(screen.getByLabelText("Interview purpose"), { target: { value: "COURSE_AUDIT" } });
  expect(screen.queryByLabelText("Interview rubric")).toBeNull();
  fireEvent.change(screen.getByLabelText("Template name"), { target: { value: "Java" } });
  fireEvent.change(screen.getByLabelText("Topic"), { target: { value: "Collections" } });
  fireEvent.change(screen.getByLabelText("Duration (minutes)"), { target: { value: "5" } });
  fireEvent.click(screen.getByRole("button", { name: "Continue" }));
  await screen.findByRole("option", { name: "Java · Final" });
  fireEvent.change(screen.getByLabelText("Course audit set"), { target: { value: "audit-1" } });
  const save = screen.getByRole("button", { name: "Save template" });
  const approve = screen.getByLabelText(/I approve/);
  expect(save).toBeDisabled();
  expect(approve).toBeDisabled();
  expect(auditApi.suggestOutcomes).not.toHaveBeenCalled();
  vi.mocked(auditApi.suggestOutcomes).mockResolvedValueOnce([{ moduleId: "different", description: "Invalid outcome", bloomLevel: "CREATE", weight: 100 }]);
  fireEvent.click(screen.getByRole("button", { name: "Suggest outcomes" }));
  await screen.findByText(/Suggestions unavailable/);
  expect(screen.getByLabelText("Expected evidence")).toHaveValue("");
  fireEvent.click(screen.getByRole("button", { name: "Suggest outcomes" }));
  await screen.findByDisplayValue("Choose a Set");
  expect(screen.getByLabelText("Bloom level")).toHaveValue("APPLY");
  expect(approve).not.toBeChecked();
  fireEvent.click(approve);
  expect(save).toBeEnabled();
  fireEvent.change(screen.getByLabelText("Weight (%)"), { target: { value: "99" } });
  expect(save).toBeDisabled();
  expect(approve).not.toBeChecked();
  fireEvent.change(screen.getByLabelText("Weight (%)"), { target: { value: "100" } });
  fireEvent.change(screen.getByLabelText("Expected evidence"), { target: { value: "Apply a Set to eliminate duplicate values" } });
  fireEvent.click(approve);
  fireEvent.click(save);
  await waitFor(() => expect(api.create).toHaveBeenCalledWith(expect.objectContaining({
    purpose: "COURSE_AUDIT", interviewMode: "ASSESSMENT", rubricId: null, targetLevel: null, durationMinutes: 5,
    setId: "audit-1", expectedSetUpdatedAt: "2026-01-01", outcomesApproved: true,
    outcomes: [{ moduleId: "m1", description: "Apply a Set to eliminate duplicate values", bloomLevel: "APPLY", weight: 100 }],
  })));
});
