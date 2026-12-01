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

vi.mock("@/shared/components/layout/MainLayout", () => ({ MainLayout: ({ children, footer }: { children: ReactNode; footer?: ReactNode }) => <div>{children}{footer && <footer>{footer}</footer>}</div> }));
vi.mock("@/shared/hooks/usePermissions", () => ({ usePermissions: () => ({ hasPermission: () => true }) }));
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
const policy: ExamPolicy = { id: "policy-1", tenantId: 1, name: "Policy Java", description: "Kiểm tra", ownerScope: "ORGANIZATION", status: "ACTIVE", isActive: true, version: 7, configuration: version };
const assessment: AssessmentDTO = { id: "assessment-1", tenantId: 1, title: "Java", type: "QUIZ", status: "PUBLISHED", durationMinutes: 30, maxAttempts: 1, questionCount: 1, banks: [], isActive: true };
function show(element: ReactNode, path = "/") {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } });
  return render(<QueryClientProvider client={client}><MemoryRouter initialEntries={[path]}>{element}</MemoryRouter></QueryClientProvider>);
}
beforeEach(() => {
  vi.resetAllMocks();
  vi.stubGlobal("ResizeObserver", class {
    observe() {}
    unobserve() {}
    disconnect() {}
  });
  vi.mocked(examPolicyApi.getById).mockResolvedValue(policy);
  vi.mocked(examPolicyApi.findMatches).mockResolvedValue([]);
  vi.mocked(examPolicyApi.getAll).mockResolvedValue({ content: [policy, { ...policy, id: "other-tenant", tenantId: 2, name: "Other tenant" }], size: 10, totalElements: 2, totalPages: 1 });
  vi.mocked(examPolicyApi.getAssessmentPolicy).mockResolvedValue({ assessmentId: assessment.id, assessmentStatus: "PUBLISHED", assessmentVersionNumber: 1, policyVersion: null });
});
afterAll(() => vi.unstubAllGlobals());

describe("Exam Policy UI flow", () => {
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
    fireEvent.change(screen.getByLabelText("Tenant ID"), { target: { value: "1" } });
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
    fireEvent.change(screen.getByLabelText("Tenant ID"), { target: { value: "1" } });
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
    fireEvent.change(screen.getByLabelText("Tenant ID"), { target: { value: "1" } });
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
    expect(examPolicyApi.createAndAssign).toHaveBeenCalledWith(assessment.id, expect.objectContaining({ tenantId: 1, name: "Assessment Java policy", description: "", ownerScope: "ORGANIZATION", rules: version.rules }));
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
    await screen.findByRole("option", { name: "Japanese" });
    fireEvent.change(screen.getByLabelText("Tenant ID"), { target: { value: "1" } });
    fireEvent.change(screen.getByLabelText("Title"), { target: { value: "Japanese assessment" } });
    fireEvent.change(screen.getByLabelText("Category"), { target: { value: "1" } });
    fireEvent.click(screen.getByRole("checkbox", { name: "File upload" }));
    fireEvent.click(screen.getByRole("checkbox", { name: "Quiz" }));
    fireEvent.click(screen.getByRole("button", { name: "Next" }));
    await screen.findByRole("button", { name: "Finish and view assessment" });
    expect(assessmentApi.create).toHaveBeenCalledTimes(1);
    expect(assessmentApi.create).toHaveBeenCalledWith(expect.objectContaining({ tenantId: 1, title: "Japanese assessment" }));
    expect(screen.getByRole("tab", { name: "2. Policy" })).toHaveAttribute("aria-selected", "true");
    expect(examPolicyApi.assign).not.toHaveBeenCalled();
  });

  it("creates metadata and selected rules in one request with a numeric tenant", async () => {
    vi.mocked(examPolicyApi.create).mockResolvedValue(policy);
    show(<Routes><Route path="/exam-policies/create" element={<ExamPolicyEditorPage />} /><Route path="/exam-policies/:id" element={<p>Created detail</p>} /></Routes>, "/exam-policies/create");
    fireEvent.change(screen.getByLabelText("Policy name"), { target: { value: "New policy" } });
    fireEvent.change(screen.getByLabelText("Tenant ID"), { target: { value: "1" } });
    fireEvent.click(screen.getByRole("switch", { name: "Attempt limit" }));
    fireEvent.click(screen.getByRole("button", { name: "Create policy and configuration" }));
    await screen.findByText("Created detail");
    expect(examPolicyApi.create).toHaveBeenCalledWith({ tenantId: 1, name: "New policy", description: "", ownerScope: "ORGANIZATION", rules: [{ type: "ATTEMPT_LIMIT", config: { maxAttempts: 1 } }] });
  });

  it("uses the configuration token and a new name to copy sealed rules to a separate Policy", async () => {
    vi.mocked(examPolicyApi.updateRules).mockResolvedValue({ ...policy, id: "policy-2", name: "New Policy", configuration: { ...version, policyId: "policy-2", id: "version-2", revisionNumber: 1, state: "DRAFT", version: 0 } });
    show(<Routes><Route path="/exam-policies/:id" element={<ExamPolicyEditorPage />} /></Routes>, "/exam-policies/policy-1");
    await screen.findByText("Configuration revision 1");
    fireEvent.change(screen.getByLabelText("Maximum attempts"), { target: { value: "2" } });
    fireEvent.click(screen.getByRole("button", { name: "Save rules" }));
    fireEvent.change(await screen.findByLabelText("New policy name"), { target: { value: "New Policy" } });
    fireEvent.click(screen.getByRole("button", { name: "Create policy" }));
    await screen.findByRole("heading", { name: "New Policy" });
    expect(examPolicyApi.updateRules).toHaveBeenCalledWith("version-1", 4, [{ type: "ATTEMPT_LIMIT", config: { maxAttempts: 2 } }], { name: "New Policy", description: "Kiểm tra", ownerScope: "ORGANIZATION", allowDuplicate: undefined });
    expect(examPolicyApi.update).not.toHaveBeenCalled();
    expect(screen.queryByRole("button", { name: "Xóa Policy" })).not.toBeInTheDocument();
  });

  it("omits historical tab monitoring only when saving edited rules", async () => {
    const historical = { ...version, rules: [...version.rules, { type: "MONITOR_TAB_SWITCH" as const, config: null }] };
    vi.mocked(examPolicyApi.getById).mockResolvedValue({ ...policy, configuration: historical });
    vi.mocked(examPolicyApi.update).mockResolvedValue({ ...policy, name: "Updated metadata", configuration: historical });
    vi.mocked(examPolicyApi.updateRules).mockResolvedValue({ ...policy, configuration: { ...version, id: "version-2", state: "DRAFT", version: 0 } });
    show(<Routes><Route path="/exam-policies/:id" element={<ExamPolicyEditorPage />} /></Routes>, "/exam-policies/policy-1");
    await screen.findByText(/This configuration includes legacy tab monitoring/);
    expect(screen.queryByRole("switch", { name: "Monitor tab switches" })).not.toBeInTheDocument();
    expect(screen.getByRole("switch", { name: "Attempt limit" })).toBeChecked();
    fireEvent.change(screen.getByLabelText("Policy name"), { target: { value: "Updated metadata" } });
    fireEvent.click(screen.getByRole("button", { name: "Save details" }));
    await waitFor(() => expect(examPolicyApi.update).toHaveBeenCalledTimes(1));
    expect(examPolicyApi.updateRules).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: "Save rules" }));
    fireEvent.change(await screen.findByLabelText("New policy name"), { target: { value: "Without tab monitoring" } });
    fireEvent.click(screen.getByRole("button", { name: "Create policy" }));
    await waitFor(() => expect(examPolicyApi.updateRules).toHaveBeenCalledTimes(1));
    expect(examPolicyApi.updateRules).toHaveBeenCalledWith(version.id, version.version, version.rules, { name: "Without tab monitoring", description: "Kiểm tra", ownerScope: "ORGANIZATION", allowDuplicate: undefined });
  });

  it("still displays tab monitoring on a historical assessment link", async () => {
    vi.mocked(examPolicyApi.getAssessmentPolicy).mockResolvedValue({ assessmentId: assessment.id,
      assessmentStatus: "PUBLISHED", assessmentVersionNumber: 1,
      policyVersion: { ...version, rules: [{ type: "MONITOR_TAB_SWITCH", config: null }] } });
    show(<AssessmentPolicyPanel assessment={assessment} />);
    expect(await screen.findByText("Monitor tab switches")).toBeInTheDocument();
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

  it("creates a policy pinned to a selected rubric version", async () => {
    const id = "11111111-1111-4111-8111-111111111111";
    const rubric = { id: "rubric-version-1", rubricId: id, versionNumber: 2, title: "Java rubric", tenantId: 1, criteria: [{ name: "Correctness", maxScore: 10 }] };
    vi.mocked(examPolicyApi.getRubrics).mockResolvedValue({ content: [{ id, title: rubric.title, tenantId: 1, isActive: true }], totalPages: 1 });
    vi.mocked(examPolicyApi.getRubricVersions).mockResolvedValue({ content: [rubric], totalPages: 1 });
    vi.mocked(examPolicyApi.getRubricVersion).mockResolvedValue(rubric);
    vi.mocked(examPolicyApi.create).mockResolvedValue(policy);
    show(<Routes><Route path="/exam-policies/create" element={<ExamPolicyEditorPage />} /><Route path="/exam-policies/:id" element={<p>Created detail</p>} /></Routes>, "/exam-policies/create");
    fireEvent.change(screen.getByLabelText("Policy name"), { target: { value: "Scored policy" } });
    fireEvent.change(screen.getByLabelText("Tenant ID"), { target: { value: "1" } });
    fireEvent.click(screen.getByRole("switch", { name: "Rubric scoring" }));
    await screen.findByRole("option", { name: "Java rubric" });
    fireEvent.change(screen.getByLabelText("Rubric"), { target: { value: id } });
    await screen.findByRole("option", { name: "Version 2 · Java rubric" });
    fireEvent.change(screen.getByLabelText("Rubric version"), { target: { value: "2" } });
    await screen.findByText("Correctness: 10 points");
    fireEvent.click(screen.getByRole("button", { name: "Create policy and configuration" }));
    await screen.findByText("Created detail");
    expect(examPolicyApi.create).toHaveBeenCalledWith(expect.objectContaining({ rules: [{ type: "SCORING", config: { rubricId: id, versionNumber: 2 } }] }));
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
    expect(validatePolicyRules([{ type: "MONITOR_TAB_SWITCH", config: null }])).toBeTruthy();
    expect(validatePolicyRules([{ type: "ATTEMPT_LIMIT", config: { maxAttempts: 0 } }])).toBeTruthy();
    expect(validatePolicyRules([{ type: "ATTEMPT_LIMIT", config: { maxAttempts: 1.5 } }])).toBeTruthy();
    expect(validatePolicyRules([{ type: "SCORE_VISIBILITY", config: { mode: "AT_TIME" } }])).toBeTruthy();
    expect(validatePolicyRules([])).toBeNull();
  });

  it("caps text inputs, shows limit messages and blocks invalid tenant IDs before any request", () => {
    show(<ExamPolicyEditorPage />);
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
    fireEvent.change(screen.getByLabelText("Tenant ID"), { target: { value: "1.5" } });
    expect(screen.getByText("Enter a valid integer tenant ID.")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Create policy and configuration" })).toBeDisabled();
    for (const value of ["-3", "0"]) {
      fireEvent.change(screen.getByLabelText("Tenant ID"), { target: { value } });
      expect(screen.getByText("Tenant ID must be greater than 0.")).toBeInTheDocument();
      expect(screen.getByRole("button", { name: "Create policy and configuration" })).toBeDisabled();
    }
    fireEvent.change(screen.getByLabelText("Tenant ID"), { target: { value: "1" } });
    expect(screen.getByRole("button", { name: "Create policy and configuration" })).toBeEnabled();
    expect(examPolicyApi.create).not.toHaveBeenCalled();
    expect(examPolicyApi.findMatches).not.toHaveBeenCalled();
  });

  it("validates rule numbers and scheduled release times immediately", () => {
    show(<ExamPolicyEditorPage />);
    fireEvent.click(screen.getByRole("switch", { name: "Attempt limit" }));
    fireEvent.change(screen.getByLabelText("Maximum attempts"), { target: { value: "1.5" } });
    expect(screen.getByLabelText("Maximum attempts")).toHaveAttribute("aria-invalid", "true");
    expect(screen.getByText("Enter a whole number between 1 and 2147483647.")).toBeInTheDocument();
    fireEvent.change(screen.getByLabelText("Maximum attempts"), { target: { value: "2" } });
    expect(screen.queryByText("Enter a whole number between 1 and 2147483647.")).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole("switch", { name: "Score visibility" }));
    fireEvent.change(screen.getByLabelText("Release mode"), { target: { value: "AT_TIME" } });
    expect(screen.getByText("Select a valid release date and time.")).toBeInTheDocument();
    expect(examPolicyApi.findMatches).not.toHaveBeenCalled();
  });

  it("shows rubric names instead of IDs and keeps the ID in the saved configuration", async () => {
    const id = "6871151a-fcd7-499d-9e36-e36c525aa8ec";
    vi.mocked(examPolicyApi.getRubricVersion).mockResolvedValue({ id: "rubric-version", rubricId: id,
      versionNumber: 2, title: "Java rubric", tenantId: 1, criteria: [] });
    const configuration: PolicyVersion = { ...version, rules: [{ type: "SCORING", config: { rubricId: id, versionNumber: 2 } }] };
    show(<PolicyConfigurationSummary version={configuration} />);
    await screen.findByText("Java rubric · version 2");
    expect(screen.queryByText(new RegExp(id))).not.toBeInTheDocument();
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
    show(<PolicyCreationDialog request={{ tenantId: 1, name: "", description: "", ownerScope: "ORGANIZATION", rules: [] }}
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
