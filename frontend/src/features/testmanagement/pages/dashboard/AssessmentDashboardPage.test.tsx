import type { ReactNode } from "react";
import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { focusManager, QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { MemoryRouter } from "react-router-dom";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import AssessmentDashboardPage from "./AssessmentDashboardPage";
import { assessmentDashboardApi } from "../../api/assessment-dashboard.api";
import type { AssessmentDashboard } from "../../types/assessment-dashboard";

const accessState = vi.hoisted(() => ({ allowed: true, departmentIds: [1], global: false, allGroups: false, menuVersion: 1 }));
vi.mock("@/shared/components/layout/MainLayout", () => ({ MainLayout: ({ children }: { children: ReactNode }) => <>{children}</> }));
vi.mock("@/shared/hooks/usePermissions", () => ({ usePermissions: () => ({
  user: { email: "instructor@test" }, access: { permissionCodes: ["ASSESSMENT_READ"], menuVersion: accessState.menuVersion,
    permissionScopes: { ASSESSMENT_READ: { global: accessState.global, departmentIds: accessState.departmentIds } } },
  hasPermission: (permission: string) => permission === "ASSESSMENT_GROUP_VIEW_ALL" ? accessState.allGroups : accessState.allowed,
  hasGlobalPermission: () => accessState.global,
  canAccessDepartment: (_permission: string, id: number) => accessState.allowed && (accessState.global || accessState.departmentIds.includes(id)),
  isAccessLoading: false, isAccessError: false, refetchAccess: vi.fn(),
}) }));
vi.mock("../../hooks/useDepartmentNames", () => ({ useDepartmentNames: () => ({
  departmentsQuery: { data: { 1: "Engineering", 2: "Other department" }, isError: false },
}) }));
vi.mock("../../api/assessment-dashboard.api", () => ({ assessmentDashboardApi: { get: vi.fn() } }));
vi.mock("../../components/dashboard/AssessmentDashboardCharts", () => ({ AssessmentDashboardCharts: () => <div>Charts</div> }));

let data: AssessmentDashboard;
beforeEach(() => {
  accessState.allowed = true;
  accessState.departmentIds = [1]; accessState.global = false; accessState.allGroups = false; accessState.menuVersion = 1;
  data = { generatedAt: "2026-11-03T03:00:00Z", trendYear: 2026, catalog: [{ status: "DRAFT", count: 2 }],
    openLinks: 1, inProgressAttempts: 2, submittedAttempts: 3, monthlyActivity: [], upcomingSessions: [],
    recentSubmissions: [{ assessmentId: "exam", groupId: "link", attemptId: "attempt", title: "Java quiz", candidateName: "Tien", attemptNumber: 2, submittedAt: "2026-11-03T02:00:00Z" }],
    scores: { released: 0, averageScore: null, passed: 0, failed: 0, passRate: null, thresholdNotConfigured: 0, pendingGrading: 2, pendingRelease: 1, unavailable: 0 } };
  vi.mocked(assessmentDashboardApi.get).mockImplementation(async () => data);
});
afterEach(() => { cleanup(); focusManager.setFocused(undefined); vi.clearAllMocks(); });
function show() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const page = () => <QueryClientProvider client={client}><MemoryRouter><AssessmentDashboardPage /></MemoryRouter></QueryClientProvider>;
  const view = render(page());
  return () => view.rerender(page());
}

it("keeps dashboard data when focus refreshes unrelated access data or reorders departments", async () => {
  accessState.departmentIds = [1, 3];
  const rerender = show();
  await screen.findByText("Official results");
  await act(async () => {
    focusManager.setFocused(false);
    accessState.departmentIds = [3, 1, 1];
    accessState.menuVersion++;
    rerender();
    focusManager.setFocused(true);
    await new Promise(resolve => setTimeout(resolve, 30));
  });
  expect(assessmentDashboardApi.get).toHaveBeenCalledTimes(1);
  expect(screen.getByText("Official results")).toBeInTheDocument();
});

it("reloads when department scope or group visibility actually changes", async () => {
  const rerender = show();
  await screen.findByText("Official results");
  accessState.departmentIds = [1, 2]; rerender();
  await waitFor(() => expect(assessmentDashboardApi.get).toHaveBeenCalledTimes(2));
  await screen.findByText("Official results");
  accessState.allGroups = true; rerender();
  await waitFor(() => expect(assessmentDashboardApi.get).toHaveBeenCalledTimes(3));
  await screen.findByText("Official results");
  accessState.allowed = false; rerender();
  expect(screen.getByRole("alert")).toHaveTextContent("do not have access");
  expect(screen.queryByText("Official results")).not.toBeInTheDocument();
});

it("shows scoped department names, pending results and existing submission links", async () => {
  show();
  await screen.findByText("Official results");
  expect(screen.getByRole("option", { name: "Engineering" })).toBeInTheDocument();
  expect(screen.queryByRole("option", { name: "Other department" })).not.toBeInTheDocument();
  expect(screen.getAllByText("—")).toHaveLength(2);
  expect(screen.getByText(/Pending grading:/)).toHaveTextContent("2");
  expect(screen.getByRole("link", { name: /Tien/ })).toHaveAttribute("href", "/candidates/exam/link/attempts/attempt");
});

it("sends filters and preserves them on refresh", async () => {
  show();
  await screen.findByText("Official results");
  fireEvent.change(screen.getByLabelText("Department"), { target: { value: "1" } });
  fireEvent.change(screen.getByLabelText("Assessment type"), { target: { value: "QUIZ" } });
  await waitFor(() => expect(assessmentDashboardApi.get).toHaveBeenLastCalledWith(expect.objectContaining({ departmentId: 1, type: "QUIZ" })));
  await waitFor(() => expect(screen.getByRole("button", { name: "Refresh Data" })).not.toBeDisabled());
  const calls = vi.mocked(assessmentDashboardApi.get).mock.calls.length;
  fireEvent.click(screen.getByRole("button", { name: "Refresh Data" }));
  await waitFor(() => expect(assessmentDashboardApi.get).toHaveBeenCalledTimes(calls + 1));
  expect(assessmentDashboardApi.get).toHaveBeenLastCalledWith(expect.objectContaining({ departmentId: 1, type: "QUIZ" }));
});

it("does not present failed requests as zero activity", async () => {
  vi.mocked(assessmentDashboardApi.get).mockRejectedValue(new Error("Unavailable"));
  show();
  expect(await screen.findByRole("alert")).toHaveTextContent("Could not load the dashboard");
  expect(screen.queryByText("Official results")).not.toBeInTheDocument();
});

it("does not fetch without assessment read permission", async () => {
  accessState.allowed = false;
  show();
  expect(screen.getByRole("alert")).toHaveTextContent("do not have access");
  expect(assessmentDashboardApi.get).not.toHaveBeenCalled();
});

it("shows real empty state with no artificial average or pass rate", async () => {
  data.catalog = []; data.recentSubmissions = []; data.submittedAttempts = 0;
  show();
  expect(await screen.findByText("No submitted attempts.")).toBeInTheDocument();
  expect(screen.getByText("No upcoming sessions.")).toBeInTheDocument();
  expect(screen.getAllByText("—")).toHaveLength(2);
});
