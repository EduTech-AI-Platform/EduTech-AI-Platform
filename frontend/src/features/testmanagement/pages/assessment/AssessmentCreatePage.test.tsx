import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { MemoryRouter } from "react-router-dom";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import type { ReactNode } from "react";
import { assessmentApi } from "../../api/assessment.api";
import { assessmentCategoryApi } from "../../api/assessment_category.api";
import { currentAccessApi } from "@/shared/auth/api/access.api";
import type { AssessmentDTO } from "../../types/assessment";
import AssessmentCreatePage from "./AssessmentCreatePage";

vi.mock("@/shared/hooks/usePermissions", () => ({
  usePermissions: () => ({
    user: { email: "author@example.com" },
    access: { permissionScopes: {}, globalPermissionCodes: [] },
    hasPermission: () => true,
    canAccessDepartment: () => true,
    isAccessLoading: false,
    isAccessError: false,
    refetchAccess: vi.fn(),
  }),
}));
vi.mock("@/shared/auth/api/access.api", () => ({
  currentAccessApi: { getDepartments: vi.fn() },
}));

vi.mock("../../api/assessment.api", () => ({ assessmentApi: {
  getById: vi.fn(), getBankOptions: vi.fn(), getBankQuestionStats: vi.fn(), create: vi.fn(), update: vi.fn(), checkAvailability: vi.fn(),
} }));
vi.mock("../../api/assessment_category.api", () => ({ assessmentCategoryApi: { getPage: vi.fn() } }));
vi.mock("@/shared/components/layout/MainLayout", () => ({ MainLayout: ({ children }: { children: ReactNode }) => <>{children}</> }));
vi.mock("../../components/AssessmentQuestionPicker", () => ({ AssessmentQuestionPicker: ({ onBack }: { onBack: () => void }) =>
  <div>Question selection<button onClick={onBack}>Edit configuration</button></div> }));
vi.mock("../../components/AssessmentPolicyPanel", () => ({ AssessmentPolicyPanel: () => null }));

afterEach(() => { cleanup(); vi.unstubAllGlobals(); });

beforeEach(() => {
  vi.resetAllMocks();
  vi.stubGlobal("ResizeObserver", class { observe() {} unobserve() {} disconnect() {} });
  vi.mocked(currentAccessApi.getDepartments).mockResolvedValue([{ id: 1, name: "IT" }]);
  vi.mocked(assessmentCategoryApi.getPage).mockResolvedValue({ content: [{ id: 1, name: "Category" }], items: [],
    page: 0, size: 100, totalPages: 1, totalElements: 1, hasNext: false, hasPrevious: false });
  vi.mocked(assessmentApi.getBankOptions).mockResolvedValue([
    { id: "a", name: "Bank A", questionType: "QUIZ", status: "PUBLISHED" },
    { id: "b", name: "Bank B", questionType: "QUIZ", status: "PUBLISHED" },
  ]);
  vi.mocked(assessmentApi.getBankQuestionStats).mockResolvedValue(["a", "b"].map((bankId) => ({
    bankId, bankName: `Bank ${bankId}`, questionType: "QUIZ", availableQuestionCount: 5,
    availableEasyCount: 5, availableMediumCount: 0, availableHardCount: 0, easyMinPoints: 1, easyMaxPoints: 1,
  })));
  vi.mocked(assessmentApi.checkAvailability).mockResolvedValue({ available: true, warnings: [] });
  vi.mocked(assessmentApi.create).mockImplementation(async (payload) => {
    const created = { ...payload, id: "exam", status: "DRAFT",
      banks: payload.banks?.map((bank) => ({ ...bank, bankName: "Bank", questions: [] })),
    } as AssessmentDTO;
    vi.mocked(assessmentApi.getById).mockResolvedValue(created);
    return created;
  });
});

function renderPage(entry = "/assessments/create") {
  return render(<QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
    <MemoryRouter initialEntries={[entry]}><AssessmentCreatePage /></MemoryRouter>
  </QueryClientProvider>);
}

function refreshIsBlocked() {
  const event = new Event("beforeunload", { cancelable: true });
  window.dispatchEvent(event);
  return event.defaultPrevented;
}

it("creates a draft with separate point overrides and 30/70 bank weights", async () => {
  renderPage();
  const title = await screen.findByLabelText("Title");
  fireEvent.change(title, { target: { value: "Scoring exam" } });
  await screen.findByRole("option", { name: "IT" });
  fireEvent.change(screen.getByLabelText("Department"), { target: { value: "1" } });
  fireEvent.click(screen.getByRole("combobox", { name: "Category" }));
  fireEvent.click(await screen.findByRole("option", { name: "Category" }));
  fireEvent.submit(title.closest("form")!);
  const add = await screen.findByRole("button", { name: "Add bank" });
  await waitFor(() => expect(add).not.toBeDisabled());
  fireEvent.click(add);
  expect(screen.getByLabelText("Assessment weight (%)")).toHaveValue(100);
  fireEvent.click(add);
  const weights = screen.getAllByLabelText("Assessment weight (%)");
  expect(weights[1]).toHaveValue(0);
  expect(screen.queryByRole("status", { name: "" })).not.toBeInTheDocument();
  fireEvent.change(weights[0], { target: { value: "30" } });
  fireEvent.change(weights[1], { target: { value: "60" } });
  fireEvent.change(screen.getAllByLabelText("Easy points/question")[0], { target: { value: "2" } });
  fireEvent.change(screen.getAllByLabelText("Easy points/question")[1], { target: { value: "3.5" } });
  fireEvent.submit(weights[0].closest("form")!);
  expect(assessmentApi.create).not.toHaveBeenCalled();
  fireEvent.change(weights[1], { target: { value: "70" } });
  fireEvent.submit(weights[0].closest("form")!);
  await waitFor(() => expect(assessmentApi.create).toHaveBeenCalledWith(expect.objectContaining({ banks: [
    expect.objectContaining({ bankId: "a", easyPoints: 2, mediumPoints: null, hardPoints: null, weightPercent: 30 }),
    expect.objectContaining({ bankId: "b", easyPoints: 3.5, mediumPoints: null, hardPoints: null, weightPercent: 70 }),
  ] })));
  await screen.findByText("Question selection");
  expect(refreshIsBlocked()).toBe(false);
});

it("warns on browser refresh only while form values differ from the saved values", async () => {
  const view = renderPage();
  const title = await screen.findByLabelText("Title");
  expect(refreshIsBlocked()).toBe(false);
  fireEvent.change(title, { target: { value: "Unsaved exam" } });
  expect(refreshIsBlocked()).toBe(true);
  fireEvent.change(title, { target: { value: "" } });
  expect(refreshIsBlocked()).toBe(false);
  fireEvent.change(title, { target: { value: "Unsaved exam" } });
  view.unmount();
  expect(refreshIsBlocked()).toBe(false);
});

it("confirms bank reload for unsaved changes, preserves input and clears the warning after saving", async () => {
  const draft: AssessmentDTO = {
    id: "exam", title: "Scoring exam", description: "", departmentId: 1, categoryId: "1", categoryName: "Category",
    type: "QUIZ", contentTypes: ["QUIZ"], status: "DRAFT", durationMinutes: 30, isActive: true, questionCount: 1,
    banks: [{ bankId: "a", bankName: "Bank A", questionCount: 1, easyCount: 1, mediumCount: 0, hardCount: 0,
      easyPoints: 2, weightPercent: 100, questions: [] }],
  };
  vi.mocked(assessmentApi.getById).mockResolvedValue(draft);
  vi.mocked(assessmentApi.update).mockImplementation(async (_id, payload) => ({
    ...draft, ...payload, questionCount: payload.questionCount ?? 0,
    banks: payload.banks!.map((bank) => ({ ...bank, bankName: "Bank A", questions: [] })),
  }));
  renderPage("/assessments/create?draftId=exam");
  fireEvent.click(await screen.findByRole("button", { name: "Edit configuration" }));
  await screen.findByRole("group", { name: /Easy.*1\/5/ });
  expect(refreshIsBlocked()).toBe(false);
  const reload = screen.getByRole("button", { name: "Reload banks" });
  const initialLoads = vi.mocked(assessmentApi.getBankOptions).mock.calls.length;
  fireEvent.click(reload);
  await waitFor(() => expect(assessmentApi.getBankOptions).toHaveBeenCalledTimes(initialLoads + 1));
  await waitFor(() => expect(reload).not.toBeDisabled());
  expect(screen.queryByRole("dialog")).not.toBeInTheDocument();

  const points = screen.getByLabelText("Easy points/question");
  fireEvent.change(points, { target: { value: "3" } });
  expect(refreshIsBlocked()).toBe(true);
  fireEvent.change(points, { target: { value: "2" } });
  expect(refreshIsBlocked()).toBe(false);
  fireEvent.change(points, { target: { value: "4" } });
  const loadsBeforeWarning = vi.mocked(assessmentApi.getBankOptions).mock.calls.length;
  fireEvent.click(reload);
  fireEvent.click(within(await screen.findByRole("dialog")).getByRole("button", { name: "Cancel" }));
  expect(assessmentApi.getBankOptions).toHaveBeenCalledTimes(loadsBeforeWarning);
  expect(points).toHaveValue(4);

  fireEvent.click(reload);
  fireEvent.click(within(await screen.findByRole("dialog")).getByRole("button", { name: "Reload banks" }));
  await waitFor(() => expect(assessmentApi.getBankOptions).toHaveBeenCalledTimes(loadsBeforeWarning + 1));
  await waitFor(() => expect(reload).not.toBeDisabled());
  expect(points).toHaveValue(4);
  expect(screen.getByLabelText("Easy questions")).toHaveValue(1);
  expect(screen.getByLabelText("Assessment weight (%)")).toHaveValue(100);
  expect(refreshIsBlocked()).toBe(true);

  fireEvent.submit(points.closest("form")!);
  await screen.findByText("Question selection");
  expect(assessmentApi.update).toHaveBeenCalledWith("exam", expect.objectContaining({
    banks: [expect.objectContaining({ easyPoints: 4, weightPercent: 100 })],
  }));
  expect(refreshIsBlocked()).toBe(false);
});

it("offers every department of the tree to whoever may create assessments, nested ones with their path", async () => {
  vi.mocked(currentAccessApi.getDepartments).mockResolvedValue([
    { id: 1, name: "IT" },
    { id: 11, name: "IT / Backend" },
    { id: 2, name: "HR" },
  ]);
  renderPage();
  const select = await screen.findByLabelText("Department");
  await waitFor(() => expect(within(select).getAllByRole("option")).toHaveLength(4));
  expect(within(select).getByRole("option", { name: "IT / Backend" })).toHaveAttribute("value", "11");
  expect(screen.queryByText(/active role/)).not.toBeInTheDocument();
});

it("says so when the departments cannot be loaded and loads them again on request", async () => {
  vi.mocked(currentAccessApi.getDepartments).mockRejectedValueOnce(new Error("down")).mockResolvedValue([{ id: 1, name: "IT" }]);
  renderPage();
  await screen.findByText("Unable to load departments.");
  fireEvent.click(screen.getByRole("button", { name: "Retry" }));
  await screen.findByRole("option", { name: "IT" });
  expect(currentAccessApi.getDepartments).toHaveBeenCalledTimes(2);
});

it("tells the author when no department exists yet", async () => {
  vi.mocked(currentAccessApi.getDepartments).mockResolvedValue([]);
  renderPage();
  await screen.findByText("No active department is available for ASSESSMENT_CREATE.");
});
