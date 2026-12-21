import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { MemoryRouter } from "react-router-dom";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import type { ReactNode } from "react";
import InterviewScheduleCreatePage from "./InterviewScheduleCreatePage";
import { enrollmentApi } from "@/features/coursemanagement/api/enrollment.api";
import { trainingClassApi } from "@/features/coursemanagement/api/training-class.api";
import { interviewTemplateApi } from "@/features/testmanagement/api/interview-template.api";
import { examPolicyApi } from "@/features/testmanagement/api/exam-policy.api";
import { interviewApi } from "@/features/testmanagement/api/interview.api";

const permissions = vi.hoisted(() => ({ classes: true }));
vi.mock("@/shared/hooks/usePermissions", () => ({ usePermissions: () => ({ hasPermission: () => permissions.classes }) }));
const navigateMock = vi.hoisted(() => vi.fn());
const successToast = vi.hoisted(() => vi.fn());
vi.mock("react-router-dom", async (importOriginal) => ({ ...(await importOriginal<typeof import("react-router-dom")>()), useNavigate: () => navigateMock }));
vi.mock("sonner", () => ({ toast: { success: successToast } }));

vi.mock("@/features/interviewmanagement/hooks/useInterviewQueries", () => ({
  useInterviewRubricOptions: () => ({
    data: [{ id: "r1", title: "Java Backend", criteriaCount: 5, version: 4, targetLevel: "FRESHER" },
           { id: "r2", title: "Mixed", criteriaCount: 2, version: 1, targetLevel: null },
           { id: "r3", title: "Senior", criteriaCount: 4, version: 2, targetLevel: "SENIOR" }],
  }),
}));
vi.mock("@/shared/components/layout/MainLayout", () => ({ MainLayout: ({ children }: { children: ReactNode }) => <>{children}</> }));
vi.mock("@/features/testmanagement/hooks/useAssessmentDepartments", () => ({ useAssessmentDepartments: () => ({ tenantOptions: [{ id: 10, name: "Engineering" }] }) }));
vi.mock("@/features/coursemanagement/api/enrollment.api", () => ({ enrollmentApi: { getRoster: vi.fn() } }));
vi.mock("@/features/coursemanagement/api/training-class.api", () => ({ trainingClassApi: { getPage: vi.fn(), getById: vi.fn() } }));
vi.mock("@/features/testmanagement/api/interview-template.api", () => ({ interviewTemplateApi: { list: vi.fn(), get: vi.fn(), estimateCredit: vi.fn() } }));
vi.mock("@/features/testmanagement/api/exam-policy.api", () => ({ examPolicyApi: { getAll: vi.fn(), getById: vi.fn() } }));
vi.mock("@/features/testmanagement/api/interview.api", () => ({ interviewApi: { createBatch: vi.fn() } }));

function renderPage() { render(<QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}><MemoryRouter><InterviewScheduleCreatePage /></MemoryRouter></QueryClientProvider>); }
function add(name: string, email: string) { fireEvent.change(screen.getByLabelText("Name"), { target: { value: name } }); fireEvent.change(screen.getByLabelText("Email"), { target: { value: email } }); fireEvent.click(screen.getByRole("button", { name: /Add candidate/ })); }
function future() { const d = new Date(Date.now() + 86400000); return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 16); }

beforeEach(() => {
  permissions.classes = true;
  sessionStorage.clear();
  sessionStorage.setItem("email", "owner@example.com");
  vi.mocked(trainingClassApi.getPage).mockResolvedValue({ content: [{ id: 5, code: "C1", name: "Java" }], totalPages: 1 } as never);
  vi.mocked(trainingClassApi.getById).mockResolvedValue({ id: 5, departmentId: 10 } as never);
  vi.mocked(interviewTemplateApi.list).mockResolvedValue({ content: [{ id: "t1", name: "Mẫu", archived: false }], totalPages: 1 } as never);
  vi.mocked(interviewTemplateApi.get).mockResolvedValue({ id: "t1", version: 2, rubricId: "r1", targetLevel: "FRESHER", durationMinutes: 30, questions: [{ question: "Câu mẫu?", required: true }] } as never);
});
afterEach(() => { cleanup(); sessionStorage.clear(); vi.clearAllMocks(); });

it("restores a guest draft after leaving and returning", async () => {
  renderPage();
  fireEvent.change(screen.getByLabelText("Candidate source"), { target: { value: "guest" } });
  add("Lan", "lan@example.com");
  fireEvent.change(screen.getByLabelText("Name"), { target: { value: "Đang nhập" } });
  cleanup();
  renderPage();
  expect(screen.getByLabelText("Candidate source")).toHaveValue("guest");
  expect(screen.getByText(/Lan · lan@example.com/)).toBeInTheDocument();
  expect(screen.getByLabelText("Name")).toHaveValue("Đang nhập");
});

it("keeps an uncertain submission locked when the page is reopened", async () => {
  vi.mocked(interviewApi.createBatch).mockImplementation(() => new Promise(() => {}));
  renderPage();
  fireEvent.change(screen.getByLabelText("Candidate source"), { target: { value: "guest" } });
  add("Lan", "lan@example.com");
  fireEvent.click(screen.getByRole("button", { name: "Continue" }));
  await screen.findByRole("option", { name: "Mẫu" });
  fireEvent.change(screen.getByLabelText("Interview template"), { target: { value: "t1" } });
  fireEvent.change(screen.getByLabelText("Schedule name"), { target: { value: "Lịch Java" } });
  fireEvent.change(screen.getByLabelText("Start time"), { target: { value: future() } });
  await screen.findByText(/Câu mẫu/);
  fireEvent.click(screen.getByRole("button", { name: "Send invitations" }));
  await waitFor(() => expect(interviewApi.createBatch).toHaveBeenCalled());
  cleanup(); renderPage();
  expect(await screen.findByRole("alert")).toHaveTextContent("Check the schedule list or use Check result before creating another schedule.");
  expect(screen.getByRole("button", { name: "Check result" })).toBeEnabled();
  expect(screen.getByRole("button", { name: "Send invitations" })).toBeDisabled();
});

it("waits for the complete class roster before submitting a restored draft", async () => {
  let finishRoster!: (value: never) => void;
  vi.mocked(enrollmentApi.getRoster).mockImplementation(() => new Promise(resolve => { finishRoster = resolve; }));
  sessionStorage.setItem("interview-draft:v1:owner@example.com:schedule-create", JSON.stringify({ step: 2, kind: "class", classId: "5", departmentId: "10", manual: [{ key: "guest:1", participantId: "00000000-0000-4000-8000-000000000001", name: "Guest", email: "guest@example.com" }], templateId: "t1", scheduleName: "Java", start: future() }));
  vi.mocked(interviewApi.createBatch).mockImplementation(async candidates => ({ results: candidates.map(c => ({ userId: c.userId ?? null, participantId: c.participantId ?? null, status: "CREATED", message: null })) }));
  renderPage();
  await screen.findByText(/Câu mẫu/);
  expect(screen.getByRole("button", { name: "Send invitations" })).toBeDisabled();
  expect(interviewApi.createBatch).not.toHaveBeenCalled();
  finishRoster({ content: [{ traineeId: 42, fullName: "An", personalEmail: "an@example.com" }], totalPages: 1 } as never);
  await waitFor(() => expect(screen.getByRole("button", { name: "Send invitations" })).toBeEnabled());
  fireEvent.click(screen.getByRole("button", { name: "Send invitations" }));
  await waitFor(() => expect(interviewApi.createBatch).toHaveBeenCalled());
  expect(vi.mocked(interviewApi.createBatch).mock.calls.at(-1)?.[0]).toEqual(expect.arrayContaining([expect.objectContaining({ userId: 42 }), expect.objectContaining({ candidateEmail: "guest@example.com" })]));
});

it("loads every roster page, keeps manual guests and submits exact template reference with departmentId", async () => {
  vi.mocked(enrollmentApi.getRoster).mockImplementation(async ({ page }) => ({ content: page === 0 ? [{ traineeId: 42, fullName: "An", personalEmail: "an@example.com" }] : [{ traineeId: 43, fullName: "Binh", personalEmail: "binh@example.com" }], totalPages: 2 } as never));
  vi.mocked(interviewApi.createBatch).mockImplementation(async candidates => ({ results: candidates.map(c => ({ userId: c.userId ?? null, participantId: c.participantId ?? null, status: "CREATED", message: null })) }));
  renderPage();
  fireEvent.change(screen.getByLabelText("Department"), { target: { value: "10" } });
  await screen.findByRole("option", { name: /C1/ });
  fireEvent.change(screen.getByLabelText("Class"), { target: { value: "5" } });
  expect(await screen.findByText(/Binh ·/)).toBeInTheDocument();
  add("Guest", "guest@example.com");
  fireEvent.click(screen.getByRole("button", { name: "Continue" }));
  fireEvent.change(await screen.findByLabelText("Interview template"), { target: { value: "t1" } });
  fireEvent.change(screen.getByLabelText("Schedule name"), { target: { value: "Phỏng vấn Java" } });
  expect(await screen.findByText(/Câu mẫu\?/)).toBeInTheDocument();
  fireEvent.change(screen.getByLabelText("Start time"), { target: { value: future() } });
  fireEvent.click(screen.getByRole("button", { name: "Send invitations" }));
  await waitFor(() => expect(interviewApi.createBatch).toHaveBeenCalledOnce());
  expect(vi.mocked(interviewApi.createBatch).mock.calls[0][1]).toBe("Phỏng vấn Java");
  const sent = vi.mocked(interviewApi.createBatch).mock.calls[0][0];
  expect(sent).toHaveLength(3);
  expect(sent).toEqual(expect.arrayContaining([expect.objectContaining({ departmentId: 10, userId: 42, templateId: "t1", enterprise: true, expectedTemplateVersion: 2, expectedRubricVersion: 4, rubricId: "r1", targetLevel: "FRESHER" }), expect.objectContaining({ departmentId: 10, userId: 43 }), expect.objectContaining({ candidateName: "Guest", candidateEmail: "guest@example.com", participantId: expect.any(String) })]));
  expect(sent[0]).not.toHaveProperty("tenantId");
  await waitFor(() => expect(navigateMock).toHaveBeenCalledWith("/interviews"));
  expect(sessionStorage.getItem("interview-draft:v1:owner@example.com:schedule-create")).toBeNull();
  expect(successToast).toHaveBeenCalledWith("Schedule created");
  expect(screen.queryByText(/Check unsuccessful invitations/)).not.toBeInTheDocument();
});

it("sends the same department recording policy version for every candidate", async () => {
  const policy = { id: "p1", name: "Video review", departmentId: 10, status: "ACTIVE", isActive: true, version: 31, ownerScope: "PERSONAL", targetType: "INTERVIEW" } as const;
  vi.mocked(examPolicyApi.getAll).mockResolvedValue({ content: [policy], totalPages: 1, size: 25, totalElements: 1 });
  vi.mocked(examPolicyApi.getById).mockResolvedValue({ ...policy, configuration: {
    id: "v1", policyId: policy.id, version: 3, revisionNumber: 1, state: "SEALED",
    rules: [{ type: "INTERVIEW_RECORDING", config: { saveVideoRecording: true, allowCandidateReplay: true } }],
  } });
  vi.mocked(interviewApi.createBatch).mockResolvedValue({ results: [] });
  renderPage();
  fireEvent.change(screen.getByLabelText("Candidate source"), { target: { value: "guest" } });
  fireEvent.change(screen.getByLabelText("Department"), { target: { value: "10" } });
  add("An", "an@example.com"); add("Binh", "binh@example.com");
  fireEvent.click(screen.getByRole("button", { name: "Continue" }));
  await screen.findByRole("option", { name: "Mẫu" });
  fireEvent.change(screen.getByLabelText("Interview template"), { target: { value: "t1" } });
  fireEvent.change(screen.getByLabelText("Schedule name"), { target: { value: "Java" } });
  await screen.findByText(/Câu mẫu\?/);
  fireEvent.change(screen.getByLabelText("Start time"), { target: { value: future() } });
  fireEvent.change(screen.getByLabelText("Interview policy"), { target: { value: "" } });
  expect(screen.getByRole("button", { name: "Send invitations" })).toBeDisabled();
  await screen.findByRole("option", { name: "Video review" });
  fireEvent.change(screen.getByLabelText("Interview policy"), { target: { value: "p1" } });
  await screen.findByText(/Candidate replay for 7 days/);
  expect(screen.getByRole("link", { name: "View policy" })).toHaveAttribute("href", "/interview-policies/p1?view=summary");
  expect(screen.getByRole("link", { name: "View criteria" })).toHaveAttribute("href", "/rubrics/r1?kind=INTERVIEW");
  cleanup();
  renderPage();
  await screen.findByText(/Candidate replay for 7 days/);
  await waitFor(() => expect(screen.getByRole("button", { name: "Send invitations" })).toBeEnabled());
  fireEvent.click(screen.getByRole("button", { name: "Send invitations" }));
  await waitFor(() => expect(interviewApi.createBatch).toHaveBeenCalledOnce());
  const sent = vi.mocked(interviewApi.createBatch).mock.calls[0][0];
  expect(sent).toHaveLength(2);
  for (const candidate of sent) expect(candidate).toMatchObject({ departmentId: 10, policyVersionId: "v1", expectedPolicyVersion: 3 });
});

it("explains partial failures without allowing an accidental resubmission", async () => {
  vi.mocked(interviewApi.createBatch).mockImplementation(async candidates => ({ results: candidates.map((c, index) => ({ userId: c.userId ?? null, participantId: c.participantId ?? null, status: index === 0 ? "CREATED" : "FAILED", message: null })) }));
  renderPage();
  fireEvent.change(screen.getByLabelText("Department"), { target: { value: "10" } });
  fireEvent.change(screen.getByLabelText("Candidate source"), { target: { value: "guest" } });
  add("An", "an@example.com"); add("Binh", "binh@example.com");
  fireEvent.click(screen.getByRole("button", { name: "Continue" }));
  await screen.findByRole("option", { name: "Mẫu" });
  fireEvent.change(await screen.findByLabelText("Interview template"), { target: { value: "t1" } });
  fireEvent.change(screen.getByLabelText("Schedule name"), { target: { value: "Java" } });
  await screen.findByText(/Câu mẫu\?/);
  fireEvent.change(screen.getByLabelText("Start time"), { target: { value: future() } });
  fireEvent.click(screen.getByRole("button", { name: "Send invitations" }));
  expect(await screen.findByText("Binh: Failed")).toBeInTheDocument();
  expect(navigateMock).not.toHaveBeenCalled();
  expect(successToast).not.toHaveBeenCalled();
  expect(screen.getByText(/Check unsuccessful invitations/)).toBeInTheDocument();
  expect(screen.getByRole("button", { name: "Send invitations" })).toBeDisabled();
});

it("blocks missing roster emails and reports roster errors", async () => {
  vi.mocked(enrollmentApi.getRoster).mockResolvedValue({ content: [{ traineeId: 42, fullName: "An", personalEmail: null }], totalPages: 1 } as never);
  renderPage(); fireEvent.change(screen.getByLabelText("Department"), { target: { value: "10" } });
  await screen.findByRole("option", { name: /C1/ }); fireEvent.change(screen.getByLabelText("Class"), { target: { value: "5" } });
  await screen.findByText(/Missing email/); fireEvent.click(screen.getByRole("button", { name: "Continue" }));
  expect(screen.getByRole("alert")).toHaveTextContent("valid email");
  expect(interviewApi.createBatch).not.toHaveBeenCalled();
});

it("supports guest entry and retains values when going back", async () => {
  renderPage(); fireEvent.change(screen.getByLabelText("Department"), { target: { value: "10" } });
  fireEvent.change(screen.getByLabelText("Candidate source"), { target: { value: "guest" } });
  add("Lan", "lan@example.com"); add("Lan khác", "LAN@example.com");
  expect(screen.getByRole("alert")).toHaveTextContent("Email already");
  fireEvent.click(screen.getByRole("button", { name: "Continue" }));
  fireEvent.click(screen.getByRole("button", { name: "Back" }));
  expect(screen.getByText(/Lan · lan@example.com/)).toBeInTheDocument();
});

it("allows guest invitations without a department", async () => {
  vi.mocked(interviewApi.createBatch).mockImplementation(async candidates => ({ results: candidates.map(c => ({ userId: null, participantId: c.participantId ?? null, status: "CREATED", message: null })) }));
  renderPage();
  fireEvent.change(screen.getByLabelText("Candidate source"), { target: { value: "guest" } });
  expect(screen.getByRole("option", { name: "No department" })).toBeInTheDocument();
  expect(screen.getByLabelText("Department")).toHaveValue("none");
  expect(screen.getByLabelText("Candidate source").compareDocumentPosition(screen.getByLabelText("Department")) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  fireEvent.change(screen.getByLabelText("Department"), { target: { value: "none" } });
  add("Lan", "lan@example.com");
  fireEvent.click(screen.getByRole("button", { name: "Continue" }));
  await screen.findByRole("option", { name: "Mẫu" });
  fireEvent.change(screen.getByLabelText("Interview template"), { target: { value: "t1" } });
  fireEvent.change(screen.getByLabelText("Schedule name"), { target: { value: "Guest interview" } });
  await screen.findByText(/Câu mẫu\?/);
  fireEvent.change(screen.getByLabelText("Start time"), { target: { value: future() } });
  fireEvent.click(screen.getByRole("button", { name: "Send invitations" }));
  await waitFor(() => expect(interviewApi.createBatch).toHaveBeenCalled());
  expect(vi.mocked(interviewApi.createBatch).mock.calls.at(-1)?.[0][0]).not.toHaveProperty("departmentId");
});

it("rejects a class from a different department", async () => {
  vi.mocked(trainingClassApi.getById).mockResolvedValue({ id: 5, departmentId: 11 } as never);
  vi.mocked(enrollmentApi.getRoster).mockResolvedValue({ content: [{ traineeId: 42, fullName: "An", personalEmail: "an@example.com" }], totalPages: 1 } as never);
  renderPage(); fireEvent.change(screen.getByLabelText("Department"), { target: { value: "10" } });
  await screen.findByRole("option", { name: /C1/ }); fireEvent.change(screen.getByLabelText("Class"), { target: { value: "5" } });
  await screen.findByText(/An ·/); await waitFor(() => expect(trainingClassApi.getById).toHaveBeenCalled());
  fireEvent.click(screen.getByRole("button", { name: "Continue" }));
  expect(screen.getByRole("alert")).toHaveTextContent("does not match");
  expect(interviewApi.createBatch).not.toHaveBeenCalled();
});

it("keeps a past start time editable and never sends an invalid schedule", async () => {
  renderPage();
  fireEvent.change(screen.getByLabelText("Candidate source"), { target: { value: "guest" } });
  add("An", "an@example.com");
  fireEvent.click(screen.getByRole("button", { name: "Continue" }));
  await screen.findByRole("option", { name: "Mẫu" });
  fireEvent.change(screen.getByLabelText("Interview template"), { target: { value: "t1" } });
  fireEvent.change(screen.getByLabelText("Schedule name"), { target: { value: "Java" } });
  expect(await screen.findByText("Technical Interview")).toBeInTheDocument();
  fireEvent.change(screen.getByLabelText("Start time"), { target: { value: "2020-01-01T08:30" } });
  fireEvent.click(screen.getByRole("button", { name: "Send invitations" }));
  expect(screen.getByRole("alert")).toHaveTextContent("future start time");
  expect(screen.getByLabelText("Start time")).toBeEnabled();
  expect(screen.getByRole("button", { name: "Back" })).toBeEnabled();
  expect(interviewApi.createBatch).not.toHaveBeenCalled();
});

it("keeps guest invitations available without requesting a restricted class roster", async () => {
  permissions.classes = false;
  renderPage();
  expect(await screen.findByLabelText("Candidate source")).toHaveValue("guest");
  expect(screen.queryByRole("option", { name: "Class roster" })).toBeNull();
  expect(trainingClassApi.getPage).not.toHaveBeenCalled();
});

it("blocks mixed or incompatible standards before inviting anyone", async () => {
  renderPage();
  fireEvent.change(screen.getByLabelText("Candidate source"), { target: { value: "guest" } });
  add("Lan", "lan@example.com");
  fireEvent.click(screen.getByRole("button", { name: "Continue" }));
  await screen.findByRole("option", { name: "Mẫu" });
  fireEvent.change(screen.getByLabelText("Interview template"), { target: { value: "t1" } });
  const rubric = await screen.findByLabelText("Interview rubric");
  const send = screen.getByRole("button", { name: "Send invitations" });
  expect(rubric).toHaveValue("r1");
  expect(send).toBeEnabled();
  for (const id of ["r2", "r3", ""]) {
    fireEvent.change(rubric, { target: { value: id } });
    expect(send).toBeDisabled();
  }
  expect(interviewApi.createBatch).not.toHaveBeenCalled();
});

it("requires a standard for older assessment templates and estimates creator credit", async () => {
  vi.mocked(interviewTemplateApi.get).mockResolvedValueOnce({ id: "t1", version: 2, durationMinutes: 15, questionCount: 3,
    voiceProvider: "ELEVENLABS", questions: [{ question: "Java?", required: true }] } as never);
  vi.mocked(interviewTemplateApi.estimateCredit).mockResolvedValueOnce({ reservedUsd: 0.39 });
  renderPage();
  fireEvent.change(screen.getByLabelText("Candidate source"), { target: { value: "guest" } });
  add("Lan", "lan@example.com");
  fireEvent.click(screen.getByRole("button", { name: "Continue" }));
  await screen.findByRole("option", { name: "Mẫu" });
  fireEvent.change(screen.getByLabelText("Interview template"), { target: { value: "t1" } });
  expect(await screen.findByText(/Estimated reservation of .*0.39 per candidate/)).toBeInTheDocument();
  const send = screen.getByRole("button", { name: "Send invitations" });
  expect(send).toBeDisabled();
  fireEvent.change(screen.getByLabelText("Interview rubric"), { target: { value: "r1" } });
  expect(send).toBeEnabled();
});

it("schedules the approved course standard without requesting a career level", async () => {
  vi.mocked(interviewTemplateApi.get).mockResolvedValueOnce({ id: "t1", version: 4, purpose: "COURSE_AUDIT",
    outcomes: [{ moduleId: "m1", moduleTitle: "Collections", description: "Select a Set for unique entries", bloomLevel: "APPLY", weight: 100 }],
    durationMinutes: 5, questions: [{ question: "Why use Set?", required: true }] } as never);
  vi.mocked(interviewApi.createBatch).mockImplementationOnce(() => new Promise(() => {}));
  renderPage();
  fireEvent.change(screen.getByLabelText("Candidate source"), { target: { value: "guest" } });
  add("Lan", "lan@example.com");
  fireEvent.click(screen.getByRole("button", { name: "Continue" }));
  await screen.findByRole("option", { name: "Mẫu" });
  fireEvent.change(screen.getByLabelText("Interview template"), { target: { value: "t1" } });
  fireEvent.change(screen.getByLabelText("Schedule name"), { target: { value: "Check collections" } });
  fireEvent.change(screen.getByLabelText("Start time"), { target: { value: future() } });
  await screen.findByText("Select a Set for unique entries");
  expect(screen.queryByLabelText("Interview rubric")).toBeNull();
  fireEvent.click(screen.getByRole("button", { name: "Send invitations" }));
  await waitFor(() => expect(interviewApi.createBatch).toHaveBeenCalledOnce());
  const [sent] = vi.mocked(interviewApi.createBatch).mock.calls[0][0];
  expect(sent).toMatchObject({ templateId: "t1", expectedTemplateVersion: 4, enterprise: true });
  expect(sent).not.toHaveProperty("targetLevel");
  expect(sent).not.toHaveProperty("rubricId");
  expect(Date.parse(sent.plannedEndAt!) - Date.parse(sent.plannedStartAt!)).toBe(300000);
});
