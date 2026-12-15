import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { afterAll, beforeEach, describe, expect, it, vi } from "vitest";
import type { ReactNode } from "react";
import AssessmentCreatePage from "../pages/assessment/AssessmentCreatePage";
import { assessmentApi } from "../api/assessment.api";
import { assessmentCategoryApi } from "../api/assessment_category.api";
import ExamPolicyEditorPage from "../pages/exam-policy/ExamPolicyEditorPage";
import ExamPolicyListPage from "../pages/exam-policy/ExamPolicyListPage";
import { AssessmentPolicyPanel } from "./AssessmentPolicyPanel";
import { examPolicyApi } from "../api/exam-policy.api";
import type { ExamPolicy, PolicyVersion } from "../types/exam-policy";
import type { AssessmentDTO } from "../types/assessment";
import { validatePolicyRules } from "../utils/exam-policy.utils";
import { PolicyConfigurationSummary } from "./PolicyConfigurationSummary";
import { PolicyCreationDialog } from "./PolicyCreationDialog";
import { toast } from "sonner";
import { departmentApi } from "@/features/usermanagement/api/department.api";
import { currentAccessApi } from "@/shared/auth/api/access.api";

const departmentAccess = vi.hoisted(() => ({ role: "TEACHER", loading: false,
  assignments: [{ roleCode: "TEACHER", scopeType: "DEPARTMENT", departmentId: 1, departmentName: "IT" }],
}));

vi.mock("@/shared/components/layout/MainLayout", () => ({ MainLayout: ({ children, footer }: { children: ReactNode; footer?: ReactNode }) => <div>{children}{footer && <footer>{footer}</footer>}</div> }));
vi.mock("@/shared/hooks/usePermissions", () => ({ usePermissions: () => ({
  user: { email: "teacher@example.com" },
  hasPermission: () => true,
  canAccessDepartment: (_permission: string, departmentId: number) =>
    departmentAccess.role === "ADMIN" || departmentAccess.assignments.some((a) => a.departmentId === departmentId),
  activeRole: departmentAccess.role,
  isAccessLoading: departmentAccess.loading,
  isAccessError: false,
  refetchAccess: vi.fn(),
  access: { roleAssignments: departmentAccess.assignments, permissionScopes: {}, globalPermissionCodes: [] },
}) }));
vi.mock("@/shared/auth/api/access.api", () => ({ currentAccessApi: { getDepartments: vi.fn() } }));
vi.mock("@/features/usermanagement/api/department.api", () => ({ departmentApi: { getPage: vi.fn(), getTree: vi.fn() } }));
vi.mock("sonner", () => ({ toast: { success: vi.fn(), error: vi.fn() } }));
vi.mock("../api/assessment.api", () => ({ assessmentApi: { create: vi.fn(), getBankOptions: vi.fn() } }));
vi.mock("../api/assessment_category.api", () => ({ assessmentCategoryApi: { getPage: vi.fn() } }));
vi.mock("../api/exam-policy.api", () => ({ examPolicyApi: {
  getAll: vi.fn(), getArchived: vi.fn(), getById: vi.fn(), create: vi.fn(), update: vi.fn(), updateRules: vi.fn(),
  findMatches: vi.fn(), createAndAssign: vi.fn(),
  getAssessmentPolicy: vi.fn(), assign: vi.fn(), remove: vi.fn(), archiveAssessmentPolicy: vi.fn(),
  changeStatus: vi.fn(), getRubrics: vi.fn(), getRubricVersions: vi.fn(), getRubricVersion: vi.fn(),
} }));

const version: PolicyVersion = { id: "version-1", policyId: "policy-1", revisionNumber: 1, version: 4, state: "SEALED", rules: [{ type: "ATTEMPT_LIMIT", config: { maxAttempts: 1 } }] };
const policy: ExamPolicy = { id: "policy-1", departmentId: 1, name: "Policy Java", description: "Kiểm tra", ownerScope: "ORGANIZATION", status: "ACTIVE", isActive: true, version: 7, configuration: version };
const assessment: AssessmentDTO = { id: "assessment-1", departmentId: 1, title: "Java", type: "QUIZ", status: "PUBLISHED", durationMinutes: 30, questionCount: 1, banks: [], isActive: true };
function show(element: ReactNode, path = "/") {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } });
  if (departmentAccess.role !== "ADMIN" && !departmentAccess.loading) {
    for (const permission of ["ASSESSMENT_CREATE", "ASSESSMENT_UPDATE"]) {
      client.setQueryData(["assessment-departments", "options", "policy-test@example.invalid", permission, undefined, undefined],
        departmentAccess.assignments.map((assignment) => ({ id: assignment.departmentId, name: assignment.departmentName })));
    }
  }
  return render(<QueryClientProvider client={client}><MemoryRouter initialEntries={[path]}>{element}</MemoryRouter></QueryClientProvider>);
}
beforeEach(() => {
  vi.resetAllMocks();
  departmentAccess.role = "TEACHER";
  departmentAccess.loading = false;
  departmentAccess.assignments = [{ roleCode: "TEACHER", scopeType: "DEPARTMENT", departmentId: 1, departmentName: "IT" }];
  vi.mocked(currentAccessApi.getDepartments).mockImplementation(async () =>
    departmentAccess.assignments.map((assignment) => ({ id: assignment.departmentId, name: assignment.departmentName })));
  vi.stubGlobal("ResizeObserver", class {
    observe() {}
    unobserve() {}
    disconnect() {}
  });
  vi.mocked(examPolicyApi.getById).mockResolvedValue(policy);
  vi.mocked(currentAccessApi.getDepartments).mockResolvedValue([{ id: 1, name: "IT" }]);
  vi.mocked(departmentApi.getTree).mockResolvedValue([
    { id: 1, code: "IT", name: "Information Technology", children: [
      { id: 5, code: "JAVA", name: "Java Training", parentId: 1, children: [] },
    ] },
  ]);
  vi.mocked(examPolicyApi.findMatches).mockResolvedValue([]);
  vi.mocked(examPolicyApi.getAll).mockResolvedValue({ content: [policy, { ...policy, id: "other-tenant", departmentId: 2, name: "Other tenant" }], size: 10, totalElements: 2, totalPages: 1 });
  vi.mocked(examPolicyApi.getAssessmentPolicy).mockResolvedValue({ assessmentId: assessment.id, assessmentStatus: "PUBLISHED", assessmentVersionNumber: 1, policyVersion: null });
});
afterAll(() => vi.unstubAllGlobals());

describe("Exam Policy UI flow", () => {
  it("creates both access rules and displays the saved configuration-only summary", async () => {
    const rules = [{ type: "IP_RESTRICTION" as const, config: { allowedNetworks: ["192.0.2.0/24"] } },
      { type: "CANDIDATE_AGREEMENT" as const, config: { text: "I agree to the rules." } }];
    const saved = { ...policy, name: "Office policy", configuration: { ...version, rules } };
    vi.mocked(examPolicyApi.create).mockResolvedValue(saved);
    vi.mocked(examPolicyApi.getById).mockResolvedValue(saved);
    show(<Routes><Route path="/exam-policies/create" element={<ExamPolicyEditorPage />} />
      <Route path="/exam-policies/:id" element={<ExamPolicyEditorPage />} /></Routes>, "/exam-policies/create");
    fireEvent.change(screen.getByLabelText("Policy name"), { target: { value: "Office policy" } });
    await screen.findByRole("option", { name: "IT" });
    fireEvent.change(screen.getByLabelText("Department"), { target: { value: "1" } });
    fireEvent.click(screen.getByRole("switch", { name: "IP restriction" }));
    fireEvent.click(screen.getByRole("switch", { name: "Candidate agreement" }));
    expect(screen.getByRole("button", { name: "Create policy and configuration" })).toBeDisabled();
    fireEvent.change(screen.getByLabelText("Allowed IP addresses and networks"), { target: { value: "192.0.2.0/24" } });
    fireEvent.change(screen.getByLabelText("Agreement text"), { target: { value: "I agree to the rules." } });
    fireEvent.click(screen.getByRole("button", { name: "Create policy and configuration" }));
    await screen.findByText(/Configuration only; IP checks are not enforced. Networks: 192.0.2.0\/24/);
    expect(screen.getByText(/Configuration only; acceptance is not collected/)).toHaveTextContent("I agree to the rules.");
    expect(examPolicyApi.findMatches).toHaveBeenCalledWith(expect.objectContaining({ rules }));
    expect(examPolicyApi.create).toHaveBeenCalledWith(expect.objectContaining({ rules }));
  });

  it("edits access rules in a draft and restores them on a fresh load", async () => {
    const rules = [{ type: "IP_RESTRICTION", config: { allowedNetworks: ["192.0.2.0/24"] } },
      { type: "CANDIDATE_AGREEMENT", config: { text: "Original agreement" } }];
    const loaded = { ...policy, configuration: { ...version, state: "DRAFT" as const, rules } };
    const updatedRules = [rules[0], { type: "CANDIDATE_AGREEMENT", config: { text: "Updated agreement\n<b>Text</b>" } }];
    const saved = { ...loaded, configuration: { ...loaded.configuration, version: 5, rules: updatedRules } };
    vi.mocked(examPolicyApi.getById).mockResolvedValue(loaded);
    vi.mocked(examPolicyApi.updateRules).mockResolvedValue(saved);
    const page = <Routes><Route path="/exam-policies/:id" element={<ExamPolicyEditorPage />} /></Routes>;
    const view = show(page, "/exam-policies/policy-1");
    await screen.findByDisplayValue("Original agreement");
    fireEvent.change(screen.getByLabelText("Agreement text"), { target: { value: "Updated agreement\n<b>Text</b>" } });
    fireEvent.click(screen.getByRole("button", { name: "Save rules" }));
    await waitFor(() => expect(examPolicyApi.updateRules).toHaveBeenCalledWith("version-1", 4,
      updatedRules, expect.objectContaining({ name: policy.name })));
    view.unmount();
    vi.mocked(examPolicyApi.getById).mockResolvedValue(saved);
    show(page, "/exam-policies/policy-1");
    expect(await screen.findByLabelText("Agreement text")).toHaveValue("Updated agreement\n<b>Text</b>");
    expect(screen.getByRole("switch", { name: "IP restriction" })).toBeChecked();
    expect(screen.getByLabelText("Allowed IP addresses and networks")).toHaveValue("192.0.2.0/24");
  });

  it("creates recording settings through the existing policy flow and shows the saved summary", async () => {
    const recording = { type: "INTERVIEW_RECORDING" as const, config: {
      saveVideoRecording: false, saveAudioRecording: true, compressAfterDays: 14,
    } };
    const saved = { ...policy, name: "Interview policy", configuration: { ...version, rules: [recording] } };
    vi.mocked(examPolicyApi.create).mockResolvedValue(saved);
    vi.mocked(examPolicyApi.getById).mockResolvedValue(saved);
    show(<Routes><Route path="/exam-policies/create" element={<ExamPolicyEditorPage />} />
      <Route path="/exam-policies/:id" element={<ExamPolicyEditorPage />} /></Routes>, "/exam-policies/create");
    fireEvent.change(screen.getByLabelText("Policy name"), { target: { value: "Interview policy" } });
    await screen.findByRole("option", { name: "IT" });
    fireEvent.change(screen.getByLabelText("Department"), { target: { value: "1" } });
    fireEvent.click(screen.getByRole("switch", { name: "Save Audio Recording" }));
    expect(screen.getByRole("button", { name: "Create policy and configuration" })).toBeDisabled();
    fireEvent.change(screen.getByLabelText("Compress After Days"), { target: { value: "14" } });
    fireEvent.click(screen.getByRole("button", { name: "Create policy and configuration" }));
    await screen.findByText("Video: off; audio: on; compress after 14 day(s)");
    expect(examPolicyApi.findMatches).toHaveBeenCalledWith(expect.objectContaining({ rules: [recording] }));
    expect(examPolicyApi.create).toHaveBeenCalledWith(expect.objectContaining({ rules: [recording] }));
  });

  it("updates draft recording settings and retrieves them on a fresh policy load", async () => {
    const recording = { type: "INTERVIEW_RECORDING", config: {
      saveVideoRecording: false, saveAudioRecording: true, compressAfterDays: 14,
    } };
    const loaded = { ...policy, configuration: { ...version, state: "DRAFT" as const, rules: [...version.rules, recording] } };
    const updatedRule = { ...recording, config: { saveVideoRecording: true, saveAudioRecording: true, compressAfterDays: 21 } };
    const saved = { ...loaded, configuration: { ...loaded.configuration, version: 5, rules: [...version.rules, updatedRule] } };
    vi.mocked(examPolicyApi.getById).mockResolvedValue(loaded);
    vi.mocked(examPolicyApi.updateRules).mockResolvedValue(saved);
    const page = <Routes><Route path="/exam-policies/:id" element={<ExamPolicyEditorPage />} /></Routes>;
    const view = show(page, "/exam-policies/policy-1");
    expect(await screen.findByRole("switch", { name: "Save Audio Recording" })).toBeChecked();
    expect(screen.getByLabelText("Compress After Days")).toHaveValue(14);
    fireEvent.click(screen.getByRole("switch", { name: "Save Video Recording" }));
    fireEvent.change(screen.getByLabelText("Compress After Days"), { target: { value: "21" } });
    fireEvent.click(screen.getByRole("button", { name: "Save rules" }));
    await waitFor(() => expect(examPolicyApi.updateRules).toHaveBeenCalledWith("version-1", 4,
      [...version.rules, updatedRule], expect.objectContaining({ name: policy.name })));
    view.unmount();
    vi.mocked(examPolicyApi.getById).mockResolvedValue(saved);
    show(page, "/exam-policies/policy-1");
    expect(await screen.findByRole("switch", { name: "Save Video Recording" })).toBeChecked();
    expect(screen.getByRole("switch", { name: "Save Audio Recording" })).toBeChecked();
    expect(screen.getByLabelText("Compress After Days")).toHaveValue(21);
  });

  it.each(["active", "archived"])("shows department names instead of tenant IDs in the %s policy list", async (view) => {
    const page = { content: [policy, { ...policy, id: "nested-policy", departmentId: 5, name: "Nested policy" }],
      size: 10, totalElements: 2, totalPages: 1 };
    vi.mocked(examPolicyApi.getAll).mockResolvedValue(page);
    vi.mocked(examPolicyApi.getArchived).mockResolvedValue(page);
    show(<ExamPolicyListPage />);
    if (view === "archived") fireEvent.click(screen.getByRole("tab", { name: "Archived" }));
    expect(await screen.findByText("Java Training")).toBeInTheDocument();
    const table = within(screen.getByRole("table"));
    expect(table.getByRole("columnheader", { name: "Department" })).toBeInTheDocument();
    expect(table.getByText("Information Technology")).toBeInTheDocument();
    expect(table.queryByRole("columnheader", { name: "Tenant" })).not.toBeInTheDocument();
    expect(table.queryByText("1", { exact: true })).not.toBeInTheDocument();
    expect(table.queryByText("5", { exact: true })).not.toBeInTheDocument();
    expect(departmentApi.getTree).toHaveBeenCalledTimes(1);
  });

  it("shows the department name in saved policy details", async () => {
    show(<Routes><Route path="/exam-policies/:id" element={<ExamPolicyEditorPage />} /></Routes>, "/exam-policies/policy-1?view=summary");
    expect(await screen.findByText("Information Technology")).toBeInTheDocument();
    expect(screen.getByText("Department", { selector: "dt" })).toBeInTheDocument();
    expect(screen.queryByText("Tenant ID")).not.toBeInTheDocument();
  });

  it("uses assigned departments for a teacher instead of a numeric tenant input", async () => {
    show(<ExamPolicyEditorPage />);
    const picker = screen.getByRole("combobox", { name: "Department" });
    await screen.findByRole("option", { name: "IT" });
    expect(within(picker).getAllByRole("option").map((option) => option.textContent)).toEqual(["Select a department", "IT"]);
    expect(screen.queryByLabelText("Tenant ID")).not.toBeInTheDocument();
    expect(departmentApi.getPage).not.toHaveBeenCalled();
    fireEvent.change(screen.getByLabelText("Policy name"), { target: { value: "Department policy" } });
    expect(screen.getByRole("button", { name: "Create policy and configuration" })).toBeDisabled();
    fireEvent.change(picker, { target: { value: "1" } });
    expect(screen.getByRole("button", { name: "Create policy and configuration" })).toBeEnabled();
  });

  it("loads active departments for admin and sends the selected numeric department ID", async () => {
    departmentAccess.role = "ADMIN";
    vi.mocked(currentAccessApi.getDepartments).mockResolvedValue([
      { id: 42, name: "Engineering" },
    ]);
    vi.mocked(examPolicyApi.create).mockResolvedValue({ ...policy, departmentId: 42 });
    show(<ExamPolicyEditorPage />);
    await screen.findByRole("option", { name: "Engineering" });
    fireEvent.change(screen.getByLabelText("Policy name"), { target: { value: "Admin policy" } });
    fireEvent.change(screen.getByLabelText("Department"), { target: { value: "42" } });
    fireEvent.click(screen.getByRole("button", { name: "Create policy and configuration" }));
    await waitFor(() => expect(examPolicyApi.create).toHaveBeenCalledWith(expect.objectContaining({ departmentId: 42 })));
    expect(currentAccessApi.getDepartments).toHaveBeenCalledWith("ASSESSMENT_CREATE");
  });

  it.each([true, false])("blocks creation without assigned departments (access loading: %s)", async (loading) => {
    departmentAccess.assignments = [];
    departmentAccess.loading = loading;
    show(<ExamPolicyEditorPage />);
    if (loading) expect(screen.getByLabelText("Department")).toBeDisabled();
    else await screen.findByText("No active department is available for ASSESSMENT_CREATE.");
    expect(screen.getByRole("button", { name: "Create policy and configuration" })).toBeDisabled();
    expect(examPolicyApi.findMatches).not.toHaveBeenCalled();
  });

  it("keeps saving blocked when the department API fails and offers retry", async () => {
    departmentAccess.role = "ADMIN";
    vi.mocked(currentAccessApi.getDepartments).mockRejectedValue(new Error("Unavailable"));
    show(<ExamPolicyEditorPage />);
    await screen.findByText("Unable to load departments.");
    expect(screen.getByRole("button", { name: "Retry" })).toBeEnabled();
    expect(screen.getByRole("button", { name: "Create policy and configuration" })).toBeDisabled();
    expect(examPolicyApi.create).not.toHaveBeenCalled();
  });
  it("blocks saving unchanged policy details and rules", async () => {
    show(<Routes><Route path="/exam-policies/:id" element={<ExamPolicyEditorPage />} /></Routes>, "/exam-policies/policy-1");
    fireEvent.click(await screen.findByRole("button", { name: "Save details" }));
    expect(screen.getByRole("alert")).toHaveTextContent("No changes to save");
    fireEvent.click(screen.getByRole("button", { name: "Save rules" }));
    expect(screen.getByRole("alert")).toHaveTextContent("No changes to save");
    expect(examPolicyApi.create).not.toHaveBeenCalled();
    expect(examPolicyApi.update).not.toHaveBeenCalled();
    expect(examPolicyApi.updateRules).not.toHaveBeenCalled();
    expect(examPolicyApi.findMatches).not.toHaveBeenCalled();
  });

  it("locks creation while checking duplicates and opens saved details after one creation", async () => {
    let finishCheck!: (value: ExamPolicy[]) => void;
    vi.mocked(examPolicyApi.findMatches).mockReturnValue(new Promise((resolve) => { finishCheck = resolve; }));
    vi.mocked(examPolicyApi.create).mockResolvedValue(policy);
    show(<Routes><Route path="/exam-policies/create" element={<ExamPolicyEditorPage />} /><Route path="/exam-policies/:id" element={<ExamPolicyEditorPage />} /></Routes>, "/exam-policies/create");
    fireEvent.change(screen.getByLabelText("Policy name"), { target: { value: "New policy" } });
    await screen.findByRole("option", { name: "IT" });
    fireEvent.change(screen.getByLabelText("Department"), { target: { value: "1" } });
    fireEvent.click(screen.getByRole("button", { name: "Create policy and configuration" }));
    await waitFor(() => expect(screen.getByRole("button", { name: "Checking..." })).toBeDisabled());
    expect(examPolicyApi.create).not.toHaveBeenCalled();
    finishCheck([]);
    await screen.findByText("Selected policy details");
    expect(examPolicyApi.create).toHaveBeenCalledTimes(1);
    expect(screen.queryByRole("button", { name: "Create policy and configuration" })).not.toBeInTheDocument();
  });

  it("shows the linked Policy name and a highlighted sealed state without opening an editor", async () => {
    vi.mocked(examPolicyApi.getAssessmentPolicy).mockResolvedValue({ assessmentId: assessment.id, assessmentStatus: "PUBLISHED", assessmentVersionNumber: 1, policyVersion: version });
    show(<AssessmentPolicyPanel assessment={assessment} />);
    await screen.findByRole("heading", { name: "Policy Java" });
    expect(screen.getByText("SEALED")).toHaveClass("text-emerald-700");
    expect(screen.queryByRole("switch")).not.toBeInTheDocument();
    expect(screen.queryByLabelText("Search policies to assign")).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Edit configuration" }));
    await screen.findByRole("switch", { name: "Attempt limit" });
    expect(screen.queryByLabelText("New policy name")).not.toBeInTheDocument();
    expect(screen.queryByLabelText("Policy scope")).not.toBeInTheDocument();
  });

  it("opens a focused creation dialog after matching and preserves rules when going back", async () => {
    vi.mocked(examPolicyApi.findMatches).mockResolvedValue([policy]);
    show(<AssessmentPolicyPanel assessment={assessment} />);
    fireEvent.click(await screen.findByRole("button", { name: "Create a new policy for this assessment" }));
    fireEvent.click(screen.getByRole("switch", { name: "Attempt limit" }));
    fireEvent.click(screen.getByRole("button", { name: "Save and assign policy" }));
    fireEvent.click(await screen.findByRole("button", { name: "Create a separate policy" }));
    const dialog = await screen.findByRole("dialog", { name: "New policy details" });
    expect(within(dialog).getByLabelText("New policy name")).toHaveFocus();
    expect(examPolicyApi.createAndAssign).not.toHaveBeenCalled();
    fireEvent.click(within(dialog).getByRole("button", { name: "Back" }));
    expect(screen.getByRole("switch", { name: "Attempt limit" })).toBeChecked();
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });

  it("checks duplicates again if the new Policy scope changes instead of reusing an old confirmation", async () => {
    vi.mocked(examPolicyApi.findMatches).mockResolvedValueOnce([policy]).mockResolvedValueOnce([{ ...policy, ownerScope: "PERSONAL", name: "Personal Policy" }]);
    show(<AssessmentPolicyPanel assessment={assessment} />);
    fireEvent.click(await screen.findByRole("button", { name: "Create a new policy for this assessment" }));
    fireEvent.click(screen.getByRole("button", { name: "Save and assign policy" }));
    fireEvent.click(await screen.findByRole("button", { name: "Create a separate policy" }));
    fireEvent.change(await screen.findByLabelText("New policy name"), { target: { value: "Personal copy" } });
    fireEvent.change(screen.getByLabelText("Policy scope"), { target: { value: "PERSONAL" } });
    fireEvent.click(screen.getByRole("button", { name: "Create and assign policy" }));
    await screen.findByRole("dialog", { name: "Matching policies found" });
    expect(screen.getByRole("dialog")).toHaveTextContent("Personal Policy");
    expect(examPolicyApi.findMatches).toHaveBeenNthCalledWith(2, expect.objectContaining({ ownerScope: "PERSONAL" }));
    expect(examPolicyApi.createAndAssign).not.toHaveBeenCalled();
  });

  it("switches to read-only details even when reusing the same Policy currently being edited", async () => {
    vi.mocked(examPolicyApi.findMatches).mockResolvedValue([policy]);
    show(<Routes><Route path="/exam-policies/:id" element={<ExamPolicyEditorPage />} /></Routes>, "/exam-policies/policy-1");
    await screen.findByRole("button", { name: "Save rules" });
    fireEvent.change(screen.getByLabelText("Maximum attempts"), { target: { value: "2" } });
    fireEvent.change(screen.getByLabelText("Score across attempts"), { target: { value: "HIGHEST" } });
    fireEvent.click(screen.getByRole("button", { name: "Save rules" }));
    fireEvent.click(await screen.findByRole("button", { name: "Use this policy" }));
    await screen.findByText("Selected policy details");
    expect(screen.queryByRole("switch")).not.toBeInTheDocument();
    expect(screen.queryByRole("textbox")).not.toBeInTheDocument();
    expect(toast.success).toHaveBeenCalledWith(expect.stringContaining("Selected policy"), expect.objectContaining({ duration: 8000 }));
  });

  it("offers existing Policies before creating a duplicate and keeps their names", async () => {
    vi.mocked(examPolicyApi.findMatches).mockResolvedValue([policy]);
    show(<Routes><Route path="/exam-policies/create" element={<ExamPolicyEditorPage />} /><Route path="/exam-policies/:id" element={<ExamPolicyEditorPage />} /></Routes>, "/exam-policies/create");
    fireEvent.change(screen.getByLabelText("Policy name"), { target: { value: "My copy" } });
    await screen.findByRole("option", { name: "IT" });
    fireEvent.change(screen.getByLabelText("Department"), { target: { value: "1" } });
    fireEvent.click(screen.getByRole("button", { name: "Create policy and configuration" }));
    await screen.findByRole("dialog", { name: "Matching policies found" });
    expect(screen.getByRole("dialog")).toHaveTextContent("Policy Java");
    expect(examPolicyApi.create).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: "Use this policy" }));
    await screen.findByText("Selected policy details");
    expect(screen.getByRole("heading", { name: "Policy Java" })).toBeInTheDocument();
    expect(screen.queryByRole("switch")).not.toBeInTheDocument();
    expect(screen.queryByRole("textbox")).not.toBeInTheDocument();
    expect(examPolicyApi.create).not.toHaveBeenCalled();
    expect(examPolicyApi.update).not.toHaveBeenCalled();
  });

  it("creates duplicate content only after explicit confirmation", async () => {
    vi.mocked(examPolicyApi.findMatches).mockResolvedValue([policy]);
    vi.mocked(examPolicyApi.create).mockResolvedValue(policy);
    show(<Routes><Route path="/exam-policies/create" element={<ExamPolicyEditorPage />} /><Route path="/exam-policies/:id" element={<p>Created duplicate</p>} /></Routes>, "/exam-policies/create");
    fireEvent.change(screen.getByLabelText("Policy name"), { target: { value: "My separate Policy" } });
    await screen.findByRole("option", { name: "IT" });
    fireEvent.change(screen.getByLabelText("Department"), { target: { value: "1" } });
    fireEvent.click(screen.getByRole("button", { name: "Create policy and configuration" }));
    fireEvent.click(await screen.findByRole("button", { name: "Create a separate policy" }));
    await screen.findByRole("dialog", { name: "New policy details" });
    expect(screen.getByLabelText("New policy name")).toHaveFocus();
    expect(examPolicyApi.create).not.toHaveBeenCalled();
    fireEvent.change(screen.getByLabelText("New policy name"), { target: { value: "My separate Policy" } });
    fireEvent.click(screen.getByRole("button", { name: "Create policy" }));
    await screen.findByText("Created duplicate");
    expect(examPolicyApi.create).toHaveBeenCalledWith(expect.objectContaining({ name: "My separate Policy", allowDuplicate: true }));
    expect(toast.success).toHaveBeenCalledWith(expect.stringContaining("successfully"), expect.objectContaining({ duration: 8000 }));
  });

  it("reuses matching configuration edited inside Assessment without renaming either Policy", async () => {
    const matching = { ...policy, id: "policy-b", name: "Policy B", configuration: { ...version, id: "version-b", policyId: "policy-b", rules: [{ type: "ATTEMPT_LIMIT" as const, config: { maxAttempts: 3 } }] } };
    vi.mocked(examPolicyApi.findMatches).mockResolvedValue([matching]);
    vi.mocked(examPolicyApi.assign).mockResolvedValue({ assessmentId: assessment.id, assessmentStatus: "DRAFT", assessmentVersionNumber: 1, policyVersion: matching.configuration });
    show(<AssessmentPolicyPanel assessment={assessment} />);
    fireEvent.click(await screen.findByRole("button", { name: /Policy Java/ }));
    await waitFor(() => expect(screen.getByRole("button", { name: "Edit configuration" })).toBeEnabled());
    fireEvent.click(screen.getByRole("button", { name: "Edit configuration" }));
    expect(screen.queryByLabelText("New policy name")).not.toBeInTheDocument();
    fireEvent.change(await screen.findByLabelText("Maximum attempts"), { target: { value: "3" } });
    fireEvent.change(screen.getByLabelText("Score across attempts"), { target: { value: "HIGHEST" } });
    fireEvent.click(screen.getByRole("button", { name: "Save and assign policy" }));
    fireEvent.click(await screen.findByRole("button", { name: "Use this policy" }));
    await waitFor(() => expect(examPolicyApi.assign).toHaveBeenCalledWith(assessment.id, matching.configuration));
    await screen.findByRole("heading", { name: "Policy B" });
    expect(screen.queryByRole("switch")).not.toBeInTheDocument();
    expect(screen.queryByPlaceholderText("Search by policy name...")).not.toBeInTheDocument();
    expect(screen.getByText("SEALED")).toHaveClass("text-emerald-700");
    expect(examPolicyApi.createAndAssign).not.toHaveBeenCalled();
    expect(examPolicyApi.updateRules).not.toHaveBeenCalled();
    expect(examPolicyApi.update).not.toHaveBeenCalled();
    expect(version.rules[0].config?.maxAttempts).toBe(1);
  });

  it("creates and seals a named Policy from Assessment in one API call", async () => {
    vi.mocked(examPolicyApi.createAndAssign).mockResolvedValue({ assessmentId: "assessment-2", assessmentStatus: "DRAFT", assessmentVersionNumber: 2, policyVersion: version });
    show(<Routes><Route path="/" element={<AssessmentPolicyPanel assessment={assessment} />} /><Route path="/assessments/assessment-2" element={<p>New Assessment with Policy</p>} /></Routes>);
    fireEvent.click(await screen.findByRole("button", { name: "Create a new policy for this assessment" }));
    expect(screen.queryByLabelText("New policy name")).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole("switch", { name: "Attempt limit" }));
    fireEvent.click(screen.getByRole("button", { name: "Save and assign policy" }));
    fireEvent.change(await screen.findByLabelText("New policy name"), { target: { value: "Assessment Java policy" } });
    fireEvent.click(screen.getByRole("button", { name: "Create and assign policy" }));
    await screen.findByText("New Assessment with Policy");
    expect(toast.success).toHaveBeenCalledWith(expect.stringContaining("Created and assigned policy"), expect.objectContaining({ duration: 8000 }));
    expect(examPolicyApi.createAndAssign).toHaveBeenCalledWith(assessment.id, expect.objectContaining({ departmentId: 1, name: "Assessment Java policy", description: "", ownerScope: "ORGANIZATION", rules: version.rules }));
    expect(examPolicyApi.create).not.toHaveBeenCalled();
    expect(examPolicyApi.assign).not.toHaveBeenCalled();
  });

  it("does not create an unnamed Policy and preserves input after assignment failure", async () => {
    vi.mocked(examPolicyApi.createAndAssign).mockRejectedValue(new Error("Assessment changed"));
    show(<AssessmentPolicyPanel assessment={assessment} />);
    fireEvent.click(await screen.findByRole("button", { name: "Create a new policy for this assessment" }));
    fireEvent.click(screen.getByRole("button", { name: "Save and assign policy" }));
    await screen.findByRole("dialog", { name: "New policy details" });
    expect(examPolicyApi.createAndAssign).not.toHaveBeenCalled();
    fireEvent.change(screen.getByLabelText("New policy name"), { target: { value: "Keep my input" } });
    fireEvent.click(screen.getByRole("button", { name: "Create and assign policy" }));
    await screen.findByText("Assessment changed");
    expect(screen.getByLabelText("New policy name")).toHaveValue("Keep my input");
  });

  it("restores from the separate archived list using the Policy metadata token", async () => {
    const archived = { ...policy, name: "Archived Java", status: "ARCHIVED" as const };
    vi.mocked(examPolicyApi.getArchived).mockResolvedValue({ content: [archived], size: 10, totalElements: 1, totalPages: 1 });
    vi.mocked(examPolicyApi.changeStatus).mockImplementation(async () => {
      vi.mocked(examPolicyApi.getArchived).mockResolvedValue({ content: [], size: 10, totalElements: 0, totalPages: 0 });
      return { ...archived, status: "ACTIVE", version: 8 };
    });
    show(<ExamPolicyListPage />);
    await screen.findByRole("button", { name: "Policy Java" });
    expect(examPolicyApi.getArchived).not.toHaveBeenCalled();
    fireEvent.mouseDown(screen.getByRole("tab", { name: "Archived" }), { button: 0, ctrlKey: false });
    await screen.findByText("Archived Java");
    expect(screen.queryByRole("button", { name: "Archived Java" })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Details" })).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Restore policy" }));
    fireEvent.click(screen.getByRole("button", { name: "Confirm" }));
    await screen.findByText("No archived policies.");
    expect(examPolicyApi.changeStatus).toHaveBeenCalledWith(policy.id, "restore", 7);
    expect(examPolicyApi.updateRules).not.toHaveBeenCalled();
    expect(examPolicyApi.remove).not.toHaveBeenCalled();
  });

  it("saves the assessment once before opening the policy step", async () => {
    vi.mocked(assessmentApi.create).mockResolvedValue({ ...assessment, status: "DRAFT", type: "FILE_UPLOAD" });
    vi.mocked(assessmentApi.getBankOptions).mockResolvedValue([]);
    vi.mocked(assessmentCategoryApi.getPage).mockResolvedValue({ content: [{ id: 1, name: "Japanese" }], items: [], page: 0, size: 100, totalElements: 1, totalPages: 1, hasNext: false, hasPrevious: false });
    show(<AssessmentCreatePage />);
    fireEvent.click(screen.getByRole("combobox", { name: "Category" }));
    fireEvent.click(await screen.findByRole("option", { name: "Japanese" }));
    await screen.findByRole("option", { name: "IT" });
    fireEvent.change(screen.getByLabelText("Department"), { target: { value: "1" } });
    fireEvent.change(screen.getByLabelText("Title"), { target: { value: "Japanese assessment" } });
    fireEvent.click(screen.getByRole("checkbox", { name: "File upload" }));
    fireEvent.click(screen.getByRole("checkbox", { name: "Quiz" }));
    fireEvent.click(screen.getByRole("button", { name: "Next: Policy" }));
    await screen.findByRole("button", { name: "Finish and view assessment" });
    expect(assessmentApi.create).toHaveBeenCalledTimes(1);
    expect(assessmentApi.create).toHaveBeenCalledWith(expect.objectContaining({ departmentId: 1, title: "Japanese assessment" }));
    expect(screen.getByRole("tab", { name: "2. Policy" })).toHaveAttribute("aria-selected", "true");
    expect(examPolicyApi.assign).not.toHaveBeenCalled();
  });

  it("creates metadata and selected rules in one request with a numeric tenant", async () => {
    vi.mocked(examPolicyApi.create).mockResolvedValue(policy);
    show(<Routes><Route path="/exam-policies/create" element={<ExamPolicyEditorPage />} /><Route path="/exam-policies/:id" element={<p>Created detail</p>} /></Routes>, "/exam-policies/create");
    fireEvent.change(screen.getByLabelText("Policy name"), { target: { value: "New policy" } });
    await screen.findByRole("option", { name: "IT" });
    fireEvent.change(screen.getByLabelText("Department"), { target: { value: "1" } });
    fireEvent.click(screen.getByRole("switch", { name: "Attempt limit" }));
    fireEvent.click(screen.getByRole("button", { name: "Create policy and configuration" }));
    await screen.findByText("Created detail");
    expect(examPolicyApi.create).toHaveBeenCalledWith({ departmentId: 1, name: "New policy", description: "", ownerScope: "ORGANIZATION", rules: [{ type: "ATTEMPT_LIMIT", config: { maxAttempts: 1 } }] });
  });

  it("uses the configuration token and a new name to copy sealed rules to a separate Policy", async () => {
    vi.mocked(examPolicyApi.updateRules).mockResolvedValue({ ...policy, id: "policy-2", name: "New Policy", configuration: { ...version, policyId: "policy-2", id: "version-2", revisionNumber: 1, state: "DRAFT", version: 0 } });
    show(<Routes><Route path="/exam-policies/:id" element={<ExamPolicyEditorPage />} /></Routes>, "/exam-policies/policy-1");
    await screen.findByText("Configuration revision 1");
    fireEvent.change(screen.getByLabelText("Maximum attempts"), { target: { value: "2" } });
    fireEvent.change(screen.getByLabelText("Score across attempts"), { target: { value: "HIGHEST" } });
    fireEvent.click(screen.getByRole("button", { name: "Save rules" }));
    fireEvent.change(await screen.findByLabelText("New policy name"), { target: { value: "New Policy" } });
    fireEvent.click(screen.getByRole("button", { name: "Create policy" }));
    await screen.findByRole("heading", { name: "New Policy" });
    expect(examPolicyApi.updateRules).toHaveBeenCalledWith("version-1", 4, [{ type: "ATTEMPT_LIMIT", config: { maxAttempts: 2 } }, { type: "SCORE_AGGREGATION", config: { mode: "HIGHEST" } }], { name: "New Policy", description: "Kiểm tra", ownerScope: "ORGANIZATION", allowDuplicate: undefined });
    expect(examPolicyApi.update).not.toHaveBeenCalled();
    expect(screen.queryByRole("button", { name: "Xóa Policy" })).not.toBeInTheDocument();
  });

  it("omits historical tab monitoring only when saving edited rules", async () => {
    const historical = { ...version, rules: [...version.rules, { type: "MONITOR_TAB_SWITCH" as const, config: null }] };
    vi.mocked(examPolicyApi.getById).mockResolvedValue({ ...policy, configuration: historical });
    vi.mocked(examPolicyApi.update).mockResolvedValue({ ...policy, name: "Updated metadata", configuration: historical });
    vi.mocked(examPolicyApi.updateRules).mockResolvedValue({ ...policy, configuration: { ...version, id: "version-2", state: "DRAFT", version: 0 } });
    show(<Routes><Route path="/exam-policies/:id" element={<ExamPolicyEditorPage />} /></Routes>, "/exam-policies/policy-1");
    await screen.findByRole("switch", { name: "Attempt limit" });
    expect(screen.queryByRole("switch", { name: "Monitor tab switches" })).not.toBeInTheDocument();
    expect(screen.getByRole("switch", { name: "Attempt limit" })).toBeChecked();
    fireEvent.change(screen.getByLabelText("Policy name"), { target: { value: "Updated metadata" } });
    fireEvent.click(screen.getByRole("button", { name: "Save details" }));
    await screen.findByRole("heading", { name: "Updated metadata" });
    expect(examPolicyApi.update).toHaveBeenCalledTimes(1);
    expect(examPolicyApi.updateRules).not.toHaveBeenCalled();
    fireEvent.change(screen.getByLabelText("Maximum attempts"), { target: { value: "2" } });
    fireEvent.change(screen.getByLabelText("Score across attempts"), { target: { value: "HIGHEST" } });
    fireEvent.click(screen.getByRole("button", { name: "Save rules" }));
    fireEvent.change(await screen.findByLabelText("New policy name"), { target: { value: "Without tab monitoring" } });
    fireEvent.click(screen.getByRole("button", { name: "Create policy" }));
    await waitFor(() => expect(examPolicyApi.updateRules).toHaveBeenCalledTimes(1));
    expect(examPolicyApi.updateRules).toHaveBeenCalledWith(version.id, version.version, [{ type: "ATTEMPT_LIMIT", config: { maxAttempts: 2 } }, { type: "SCORE_AGGREGATION", config: { mode: "HIGHEST" } }], { name: "Without tab monitoring", description: "Kiểm tra", ownerScope: "ORGANIZATION", allowDuplicate: undefined });
  });

  it("still displays tab monitoring on a historical assessment link", async () => {
    vi.mocked(examPolicyApi.getAssessmentPolicy).mockResolvedValue({ assessmentId: assessment.id,
      assessmentStatus: "PUBLISHED", assessmentVersionNumber: 1,
      policyVersion: { ...version, rules: [{ type: "MONITOR_TAB_SWITCH", config: null }] } });
    show(<AssessmentPolicyPanel assessment={assessment} />);
    expect(await screen.findByText("MONITOR_TAB_SWITCH")).toBeInTheDocument();
  });

  it("archives a policy and leaves the editor without modifying rules", async () => {
    vi.mocked(examPolicyApi.changeStatus).mockResolvedValue({ ...policy, status: "ARCHIVED", version: 8 });
    show(<Routes><Route path="/exam-policies/:id" element={<ExamPolicyEditorPage />} /><Route path="/exam-policies" element={<p>Active policy list</p>} /></Routes>, "/exam-policies/policy-1");
    fireEvent.click(await screen.findByRole("button", { name: "Archive policy" }));
    fireEvent.click(screen.getByRole("button", { name: "Confirm" }));
    await screen.findByText("Active policy list");
    expect(examPolicyApi.changeStatus).toHaveBeenNthCalledWith(1, policy.id, "archive", 7);
    expect(examPolicyApi.updateRules).not.toHaveBeenCalled();
  });

  it("archives the whole linked policy, hides its rules and keeps the assessment", async () => {
    const linked = { assessmentId: assessment.id, assessmentStatus: "PUBLISHED", assessmentVersionNumber: 1,
      policyVersion: version, policyStatus: "ACTIVE" as const, policyMetadataVersion: 7 };
    vi.mocked(examPolicyApi.getAssessmentPolicy).mockResolvedValue(linked);
    vi.mocked(examPolicyApi.archiveAssessmentPolicy).mockResolvedValue({ ...linked, policyStatus: "ARCHIVED", policyMetadataVersion: 8 });
    show(<AssessmentPolicyPanel assessment={assessment} />);
    fireEvent.keyDown(await screen.findByRole("button", { name: "Policy actions" }), { key: "ArrowDown" });
    fireEvent.click(await screen.findByRole("menuitem", { name: "Archive linked policy" }));
    expect(screen.getByRole("dialog")).toHaveTextContent("no new assessment version is created");
    fireEvent.click(screen.getByRole("button", { name: "Confirm" }));
    await screen.findByText(/The linked policy is archived and hidden/);
    expect(screen.queryByText("Attempt limit")).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Remove policy" })).not.toBeInTheDocument();
    expect(examPolicyApi.archiveAssessmentPolicy).toHaveBeenCalledWith(assessment.id, 7);
    expect(examPolicyApi.remove).not.toHaveBeenCalled();
    expect(examPolicyApi.assign).not.toHaveBeenCalled();
  });

  it("does not offer retired SCORING rules when creating a policy", async () => {
    vi.mocked(examPolicyApi.create).mockResolvedValue(policy);
    show(<Routes><Route path="/exam-policies/create" element={<ExamPolicyEditorPage />} /><Route path="/exam-policies/:id" element={<p>Created detail</p>} /></Routes>, "/exam-policies/create");
    fireEvent.change(screen.getByLabelText("Policy name"), { target: { value: "Scored policy" } });
    await screen.findByRole("option", { name: "IT" });
    fireEvent.change(screen.getByLabelText("Department"), { target: { value: "1" } });
    expect(screen.queryByRole("switch", { name: "Rubric scoring" })).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Create policy and configuration" }));
    await screen.findByText("Created detail");
    expect(examPolicyApi.create).toHaveBeenCalledWith(expect.objectContaining({ rules: [] }));
    expect(examPolicyApi.getRubrics).not.toHaveBeenCalled();
  });

  it("keeps unsaved rules visible when the server rejects a stale update", async () => {
    vi.mocked(examPolicyApi.updateRules).mockRejectedValue(new Error("Stale version"));
    show(<Routes><Route path="/exam-policies/:id" element={<ExamPolicyEditorPage />} /></Routes>, "/exam-policies/policy-1");
    await screen.findByText("Configuration revision 1");
    fireEvent.click(screen.getByRole("switch", { name: "Randomize questions" }));
    fireEvent.click(screen.getByRole("button", { name: "Save rules" }));
    fireEvent.change(await screen.findByLabelText("New policy name"), { target: { value: "Copy Policy" } });
    fireEvent.click(screen.getByRole("button", { name: "Create policy" }));
    await screen.findByText("Stale version");
    expect(screen.getByLabelText("New policy name")).toHaveValue("Copy Policy");
    fireEvent.click(screen.getByRole("button", { name: "Back" }));
    expect(screen.getByRole("switch", { name: "Randomize questions" })).toBeChecked();
  });

  it("assigns only a matching tenant policy and follows the new assessment ID", async () => {
    vi.mocked(examPolicyApi.assign).mockResolvedValue({ assessmentId: "assessment-2", assessmentStatus: "DRAFT", assessmentVersionNumber: 2, policyVersion: version });
    show(<Routes><Route path="/" element={<AssessmentPolicyPanel assessment={assessment} />} /><Route path="/assessments/assessment-2" element={<p>New assessment draft</p>} /></Routes>);
    fireEvent.click(await screen.findByRole("button", { name: /Policy Java/ }));
    expect(screen.queryByText("Other tenant")).not.toBeInTheDocument();
    await waitFor(() => expect(screen.getByRole("button", { name: "Assign policy" })).toBeEnabled());
    fireEvent.click(screen.getByRole("button", { name: "Assign policy" }));
    fireEvent.click(screen.getByRole("button", { name: "Confirm" }));
    await screen.findByText("New assessment draft");
    expect(examPolicyApi.assign).toHaveBeenCalledWith("assessment-1", version);
  });

  it("rejects invalid attempt limits and missing scheduled release times", () => {
    expect(validatePolicyRules([{ type: "MONITOR_TAB_SWITCH", config: null }])).toBeNull();
    expect(validatePolicyRules([{ type: "ATTEMPT_LIMIT", config: { maxAttempts: 0 } }])).toBeTruthy();
    expect(validatePolicyRules([{ type: "ATTEMPT_LIMIT", config: { maxAttempts: 1.5 } }])).toBeTruthy();
    expect(validatePolicyRules([{ type: "SCORE_VISIBILITY", config: { mode: "AT_TIME" } }])).toBeTruthy();
    expect(validatePolicyRules([])).toBeNull();
  });

  it("caps text inputs and requires a department from the available options before any request", async () => {
    show(<ExamPolicyEditorPage />);
    await screen.findByRole("option", { name: "IT" });
    fireEvent.change(screen.getByLabelText("Policy name"), { target: { value: "   " } });
    expect(screen.getByText("Policy name is required.")).toBeInTheDocument();
    fireEvent.change(screen.getByLabelText("Policy name"), { target: { value: "a".repeat(256) } });
    expect(screen.getByLabelText("Policy name")).toHaveValue("a".repeat(255));
    expect(screen.getByLabelText("Policy name")).toHaveAttribute("maxlength", "255");
    expect(screen.getByText("Policy name must not exceed 255 characters.")).toBeInTheDocument();
    fireEvent.change(screen.getByLabelText("Description"), { target: { value: "a".repeat(501) } });
    expect(screen.getByLabelText("Description")).toHaveValue("a".repeat(500));
    expect(screen.getByLabelText("Description")).toHaveAttribute("maxlength", "500");
    expect(screen.getByText("Description must not exceed 500 characters.")).toBeInTheDocument();
    fireEvent.change(screen.getByLabelText("Department"), { target: { value: "1.5" } });
    expect(screen.getByText("Select a department available to your role.")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Create policy and configuration" })).toBeDisabled();
    for (const value of ["-3", "0"]) {
      fireEvent.change(screen.getByLabelText("Department"), { target: { value } });
      expect(screen.getByText("Select a department available to your role.")).toBeInTheDocument();
      expect(screen.getByRole("button", { name: "Create policy and configuration" })).toBeDisabled();
    }
    fireEvent.change(screen.getByLabelText("Department"), { target: { value: "1" } });
    expect(screen.getByRole("button", { name: "Create policy and configuration" })).toBeEnabled();
    expect(examPolicyApi.create).not.toHaveBeenCalled();
    expect(examPolicyApi.findMatches).not.toHaveBeenCalled();
  });

  it("validates rule numbers and enables visibility without release settings", () => {
    show(<ExamPolicyEditorPage />);
    fireEvent.click(screen.getByRole("switch", { name: "Attempt limit" }));
    fireEvent.change(screen.getByLabelText("Maximum attempts"), { target: { value: "1.5" } });
    expect(screen.getByLabelText("Maximum attempts")).toHaveAttribute("aria-invalid", "true");
    expect(screen.getByText("Enter a whole number between 1 and 2147483647.")).toBeInTheDocument();
    fireEvent.change(screen.getByLabelText("Maximum attempts"), { target: { value: "2" } });
    expect(screen.queryByText("Enter a whole number between 1 and 2147483647.")).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole("switch", { name: "Score visibility" }));
    fireEvent.click(screen.getByRole("switch", { name: "Answer visibility" }));
    expect(screen.getByRole("switch", { name: "Score visibility" })).toHaveAttribute("aria-checked", "true");
    expect(screen.getByRole("switch", { name: "Answer visibility" })).toHaveAttribute("aria-checked", "true");
    expect(screen.queryByLabelText("Release mode")).not.toBeInTheDocument();
    expect(screen.queryByText("Select a valid release date and time.")).not.toBeInTheDocument();
    expect(examPolicyApi.findMatches).not.toHaveBeenCalled();
  });

  it("keeps historical SCORING configuration readable as raw data", async () => {
    const id = "6871151a-fcd7-499d-9e36-e36c525aa8ec";
    vi.mocked(examPolicyApi.getRubricVersion).mockResolvedValue({ id: "rubric-version", rubricId: id,
      versionNumber: 2, title: "Java rubric", departmentId: 1, criteria: [] });
    const configuration: PolicyVersion = { ...version, rules: [{ type: "SCORING", config: { rubricId: id, versionNumber: 2 } }] };
    show(<PolicyConfigurationSummary version={configuration} />);
    await screen.findByText("SCORING");
    expect(screen.getByText(new RegExp(id))).toBeInTheDocument();
    expect(configuration.rules[0].config?.rubricId).toBe(id);
  });

  it("warns on reload only while there are unsaved changes and cleans up the listener", () => {
    const view = show(<ExamPolicyEditorPage />);
    const clean = new Event("beforeunload", { cancelable: true });
    window.dispatchEvent(clean);
    expect(clean.defaultPrevented).toBe(false);
    fireEvent.change(screen.getByLabelText("Policy name"), { target: { value: "Unsaved policy" } });
    expect(screen.queryByText("Reloading this page will discard your unsaved changes.")).not.toBeInTheDocument();
    const dirty = new Event("beforeunload", { cancelable: true });
    window.dispatchEvent(dirty);
    expect(dirty.defaultPrevented).toBe(true);
    view.unmount();
    const unmounted = new Event("beforeunload", { cancelable: true });
    window.dispatchEvent(unmounted);
    expect(unmounted.defaultPrevented).toBe(false);
  });

  it("also caps the name and description in the separate-policy dialog without blocking valid boundary values", () => {
    const submit = vi.fn();
    show(<PolicyCreationDialog request={{ departmentId: 1, name: "", description: "", ownerScope: "ORGANIZATION", rules: [] }}
      pending={false} onSubmit={submit} onCancel={vi.fn()} />);
    fireEvent.change(screen.getByLabelText("New policy name"), { target: { value: "n".repeat(260) } });
    fireEvent.change(screen.getByLabelText("New policy description"), { target: { value: "d".repeat(520) } });
    expect(screen.getByLabelText("New policy name")).toHaveValue("n".repeat(255));
    expect(screen.getByLabelText("New policy description")).toHaveValue("d".repeat(500));
    expect(screen.getByText("Description must not exceed 500 characters.")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Create policy" }));
    expect(submit).toHaveBeenCalledWith(expect.objectContaining({ name: "n".repeat(255), description: "d".repeat(500) }));
  });
});
