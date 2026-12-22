import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { StrictMode } from "react";
import { beforeEach, expect, it, vi } from "vitest";
import UserReportPage from "./UserReportPage";
import { userReportApi } from "../../api/user-report.api";
import { useCurrentAccess } from "@/shared/hooks/useCurrentAccess";

vi.mock("@/shared/hooks/useCurrentAccess", () => ({ useCurrentAccess: vi.fn() }));
vi.mock("react-redux", () => ({ useSelector: (fn: (value: unknown) => unknown) => fn({ auth: { email: "reporter@example.test" } }) }));
vi.mock("@/shared/components/page/PageScaffold", () => ({ PageScaffold: ({ children, title }: { children: React.ReactNode; title: string }) => <main><h1>{title}</h1>{children}</main> }));
vi.mock("../../api/user-report.api", () => ({ userReportApi: { catalog: vi.fn(), operational: vi.fn(), operationalDownload: vi.fn(), options: vi.fn(), preview: vi.fn(), summary: vi.fn(), export: vi.fn(), history: vi.fn(), download: vi.fn() } }));
vi.mock("sonner", () => ({ toast: { success: vi.fn(), error: vi.fn() } }));
const permissions = ["USER_READ", "USER_EXPORT", "USER_REPORT_READ", "USER_REPORT_EXPORT"];
beforeEach(() => {
  vi.clearAllMocks();
  Object.defineProperty(window, "innerWidth", { configurable: true, value: 1024 });
  window.matchMedia = vi.fn().mockImplementation((query: string) => ({ matches: query === "(max-width: 600px)" && window.innerWidth <= 600, media: query, onchange: null,
    addListener: vi.fn(), removeListener: vi.fn(), addEventListener: vi.fn(), removeEventListener: vi.fn(), dispatchEvent: vi.fn() }));
  window.history.replaceState(null, "", "/user-reports");
  vi.mocked(userReportApi.catalog).mockResolvedValue([{ code: "USER_ACCOUNT_OVERVIEW", title: "Account overview", ready: true, requiredPermissions: ["USER_READ", "USER_REPORT_READ"], exportPermissions: permissions }, { code: "USER_ONBOARDING_OVERVIEW", title: "Account onboarding", ready: true, requiredPermissions: ["USER_READ", "USER_REPORT_READ"], exportPermissions: permissions }, { code: "USER_ACCESS_REVIEW", title: "Role & Access Review", ready: true, requiredPermissions: ["USER_READ", "USER_REPORT_READ", "USER_ACCESS_REPORT_READ"], exportPermissions: [...permissions,"USER_ACCESS_REPORT_EXPORT"] }, { code: "USER_ACCOUNT_LIFECYCLE", title: "Account lifecycle history", ready: true, grain: "transition", requiredPermissions: ["USER_READ", "USER_REPORT_READ", "USER_LIFECYCLE_REPORT_READ"], exportPermissions: [...permissions,"USER_LIFECYCLE_REPORT_READ","USER_LIFECYCLE_REPORT_EXPORT"] }, { code: "USER_LOGIN_ACTIVITY", title: "Login activity", ready: true, grain: "account", requiredPermissions: ["USER_READ", "USER_REPORT_READ", "USER_LOGIN_REPORT_READ"], exportPermissions: [...permissions,"USER_LOGIN_REPORT_READ","USER_LOGIN_REPORT_EXPORT"] }]);
  vi.mocked(useCurrentAccess).mockReturnValue({ data: { permissionCodes: permissions }, isLoading: false } as never);
  vi.mocked(userReportApi.options).mockResolvedValue({ departments: [{ id: 1, label: "Training" }], roles: [] });
  vi.mocked(userReportApi.preview).mockResolvedValue({ content: [{ id: 2, account: "U02", email: "report@example.test", userType: "TRAINEE", status: "DEACTIVATED", departments: ["Training"], roles: [], createdAt: "2026-11-01T10:00:00" }], totalElements: 1, totalPages: 1 } as never);
  vi.mocked(userReportApi.summary).mockResolvedValue({ totalUsers: 1, generatedAt: "2026-11-02T00:00:00Z", statuses: [{ key: "DEACTIVATED", label: "DEACTIVATED", count: 1 }], departments: [{ key: "1", label: "Training", count: 1 }], userTypes: [{ key: "TRAINEE", label: "Trainee", count: 1 }], onboarding: { completed: 1, pending: 0, unknown: 0, completionRate: 1 }, waitingBuckets: [{ key: "0-7", label: "0–7 days", count: 1 }], cohorts: [{ key: "2026-11", label: "Nov 2026", count: 1 }] });
  vi.mocked(userReportApi.history).mockResolvedValue([]);
  vi.mocked(userReportApi.export).mockResolvedValue({ id: 5, state: "QUEUED" } as never);
});
async function show() { const view = render(<QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } })}><UserReportPage /></QueryClientProvider>); await waitFor(() => expect(screen.queryByText("Loading report catalog…")).not.toBeInTheDocument()); return view; }

it("uses the authorized catalog and renders paged access review with effective permission sources", async () => {
  vi.mocked(useCurrentAccess).mockReturnValue({ data: { permissionCodes: [...permissions,"USER_ACCESS_REPORT_READ"] }, isLoading: false } as never);
  vi.mocked(userReportApi.operational).mockResolvedValue({ reportCode:"USER_ACCESS_REVIEW", content:[{assignmentId:2,account:"Scoped reviewer",role:"Renamed role",scope:"DEPARTMENT",configuredPermissions:[{code:"USER_READ",active:true}],effectivePermissions:["USER_READ"]}], totalElements:1,totalUsers:1,fields:["account","role","scope","configuredPermissions","effectivePermissions"],generatedAt:"2026-12-09T00:00:00Z",warnings:["Current assignments only"] });
  await show();
  fireEvent.change(await screen.findByLabelText("Report"), { target:{value:"USER_ACCESS_REVIEW"} });
  fireEvent.click(screen.getByRole("button",{name:"View report"}));
  await screen.findByText("Scoped reviewer");
  expect(screen.getByText("Renamed role")).toBeInTheDocument();
  expect(screen.getByRole("button",{name:"Export Excel"})).toBeDisabled();
  expect(userReportApi.preview).not.toHaveBeenCalled();
});

it("also collapses operational report filters on a narrow viewport", async () => {
  Object.defineProperty(window, "innerWidth", { configurable: true, value: 390 });
  vi.mocked(useCurrentAccess).mockReturnValue({ data: { permissionCodes: [...permissions, "USER_ACCESS_REPORT_READ"] }, isLoading: false } as never);
  await show();
  fireEvent.change(await screen.findByLabelText("Report"), { target: { value: "USER_ACCESS_REVIEW" } });
  await screen.findByLabelText("Sensitive capability");
  const disclosure = document.querySelector("details.ur-filter-disclosure") as HTMLDetailsElement;
  expect(disclosure).toBeInTheDocument();
  expect(disclosure.open).toBe(false);
  fireEvent.click(disclosure.querySelector("summary")!);
  expect(disclosure.open).toBe(true);
  expect(screen.getByRole("form", { name: "Report filters" })).toBeVisible();
  expect(screen.getByLabelText("Role")).toBeVisible();
});

it("previews deactivated users and exports exactly the applied criteria", async () => {
  await show();
  fireEvent.click(screen.getByRole("button", { name: "User details" }));
  expect(screen.getByRole("button", { name: "Export Excel" })).toBeDisabled();
  fireEvent.change(screen.getByLabelText("Account status"), { target: { value: "DEACTIVATED" } });
  fireEvent.click(screen.getByRole("button", { name: "View report" }));
  await screen.findByText("report@example.test");
  expect(screen.getAllByText("TRAINEE").length).toBeGreaterThan(0);
  await waitFor(() => expect(screen.getByRole("button", { name: "Export Excel" })).toBeEnabled());
  fireEvent.click(screen.getByRole("button", { name: "Export Excel" }));
  await waitFor(() => expect(userReportApi.export).toHaveBeenCalledWith(
    expect.objectContaining({ criteria: expect.objectContaining({ status: "DEACTIVATED" }), kind: "DETAIL", format: "XLSX", excludeFields: [] }),
    expect.any(String), "USER_ACCOUNT_OVERVIEW"));
  fireEvent.change(screen.getByLabelText("Search users"), { target: { value: "new filter" } });
  expect(screen.getByRole("button", { name: "Export Excel" })).toBeDisabled();
  expect(screen.getByText(/Filters changed/)).toBeInTheDocument();
});
it("applies a user search and switches the account report to matching user details", async () => {
  await show();
  const search = screen.getByRole("searchbox", { name: "Search users" });
  expect(search).toHaveAttribute("placeholder", "Account, name or email");
  fireEvent.change(search, { target: { value: "report@example.test" } });
  fireEvent.click(screen.getByRole("button", { name: "View report" }));

  await screen.findByText("report@example.test");
  expect(screen.getByRole("button", { name: "User details" })).toHaveAttribute("aria-pressed", "true");
  await waitFor(() => expect(userReportApi.preview).toHaveBeenCalledWith(
    "USER_ACCOUNT_OVERVIEW", expect.objectContaining({ search: "report@example.test" }), 0, 20, expect.any(AbortSignal),
  ));
  expect(userReportApi.summary).toHaveBeenCalledWith(
    "USER_ACCOUNT_OVERVIEW", expect.objectContaining({ search: "report@example.test" }), expect.any(AbortSignal),
  );
});
it("exports selected CSV columns and user type and prevents deselecting the last column", async () => {
  await show();
  fireEvent.click(screen.getByRole("button", { name: "User details" }));
  fireEvent.change(screen.getByLabelText("User type"), { target: { value: "TRAINEE" } });
  fireEvent.click(screen.getByRole("button", { name: /Columns/ }));
  const columnLabels = ["Account", "First name", "Last name", "Email", "User type", "Status", "Departments", "Roles", "Created at", "Account setup completed at"];
  for (const label of columnLabels.filter(label => label !== "Email")) {
    fireEvent.click(screen.getByRole("checkbox", { name: label }));
  }
  expect(screen.getByRole("checkbox", { name: "Email" })).toBeDisabled();
  fireEvent.click(screen.getByRole("button", { name: "Select all columns" }));
  fireEvent.click(screen.getByRole("checkbox", { name: "Email" }));
  fireEvent.change(screen.getByLabelText("Export format"), { target: { value: "CSV" } });
  fireEvent.click(screen.getByRole("button", { name: "View report" }));
  await screen.findByText("report@example.test");
  await waitFor(() => expect(screen.getByRole("button", { name: "Export CSV" })).toBeEnabled());
  fireEvent.click(screen.getByRole("button", { name: "Export CSV" }));
  await waitFor(() => expect(userReportApi.export).toHaveBeenCalledWith(
    expect.objectContaining({ criteria: expect.objectContaining({ userType: "TRAINEE" }), kind: "DETAIL", format: "CSV", excludeFields: ["email"] }),
    expect.any(String), "USER_ACCOUNT_OVERVIEW"));
});
it("uses the selected onboarding threshold for both preview and export", async () => {
  await show();
  fireEvent.change(screen.getByLabelText("Report"), { target: { value: "USER_ONBOARDING_OVERVIEW" } });
  fireEvent.change(screen.getByLabelText("Invited accounts waiting for setup"), { target: { value: "30" } });
  fireEvent.click(screen.getByRole("button", { name: "View report" }));
  await screen.findByText(/waiting for setup over 30 days/);
  expect(userReportApi.preview).toHaveBeenCalledWith("USER_ONBOARDING_OVERVIEW", expect.objectContaining({ setupWaitingOverDays: 30 }), 0, 20, expect.any(AbortSignal));
  fireEvent.click(screen.getByRole("button", { name: "Export Excel" }));
  await waitFor(() => expect(userReportApi.export).toHaveBeenCalledWith(
    expect.objectContaining({ criteria: expect.objectContaining({ setupWaitingOverDays: 30 }) }), expect.any(String), "USER_ONBOARDING_OVERVIEW"));
});

it("does not issue preview requests for invalid dates", async () => {
  await show();
  fireEvent.change(screen.getByLabelText("Created from"), { target: { value: "2026-11-02" } });
  fireEvent.change(screen.getByLabelText("Created through"), { target: { value: "2026-11-01" } });
  fireEvent.click(screen.getByRole("button", { name: "View report" }));
  expect(screen.getByRole("alert")).toHaveTextContent("Start date must not be after end date");
  expect(userReportApi.preview).not.toHaveBeenCalled();
});
it("keeps read-only reports accessible while export stays disabled", async () => {
  vi.mocked(useCurrentAccess).mockReturnValue({ data: { permissionCodes: ["USER_READ", "USER_REPORT_READ"] }, isLoading: false } as never);
  await show(); fireEvent.click(screen.getByRole("button", { name: "User details" })); fireEvent.click(screen.getByRole("button", { name: "View report" }));
  await screen.findByText("report@example.test");
  expect(screen.getByRole("button", { name: "Export Excel" })).toBeDisabled();
});
it("does not query reports without explicit read permissions", async () => {
  vi.mocked(useCurrentAccess).mockReturnValue({ data: { permissionCodes: ["USER_READ"] }, isLoading: false } as never);
  await show();
  expect(screen.getByRole("alert")).toHaveTextContent("USER_REPORT_READ");
  expect(userReportApi.preview).not.toHaveBeenCalled(); expect(userReportApi.options).not.toHaveBeenCalled();
});
it("shows expired exports without a download action", async () => {
  vi.mocked(userReportApi.history).mockResolvedValue([{ id: 7, kind: "DETAIL", state: "EXPIRED", criteria: { includeDescendants: true }, createdAt: "2026-11-01T00:00:00Z", rowCount: 1 }] as never);
  await show(); await screen.findByText("EXPIRED");
  expect(screen.queryByRole("button", { name: "Download" })).not.toBeInTheDocument();
});

it("keeps the catalog request stable during React StrictMode effect replay", async () => {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } });
  render(<StrictMode><QueryClientProvider client={client}><UserReportPage /></QueryClientProvider></StrictMode>);
  await screen.findByLabelText("Report");
  expect(userReportApi.catalog).toHaveBeenCalledTimes(1);
});

it("reuses the actor-scoped catalog when returning to reports within its stale window", async () => {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } });
  const firstView = render(<QueryClientProvider client={client}><UserReportPage /></QueryClientProvider>);
  await screen.findByLabelText("Report");
  firstView.unmount();
  await new Promise(resolve => window.setTimeout(resolve, 0));
  render(<QueryClientProvider client={client}><UserReportPage /></QueryClientProvider>);
  await screen.findByLabelText("Report");
  expect(userReportApi.catalog).toHaveBeenCalledTimes(1);
});

it("gives every report form control an id or name", async () => {
  const view = await show();
  const fields = [...view.container.querySelectorAll("input, select, textarea")];
  expect(fields.length).toBeGreaterThan(0);
  expect(fields.filter(field => !field.id && !field.getAttribute("name"))).toHaveLength(0);
});

it("shows account inventory as a status and classification view", async () => {
  await show();
  expect(screen.getByRole("heading", { name: "Account inventory" })).toBeInTheDocument();
  expect(screen.getByRole("button", { name: "By status" })).toHaveAttribute("aria-pressed", "true");
  expect(screen.getByLabelText("Role")).toBeInTheDocument();
  expect(screen.queryByLabelText("Account setup")).not.toBeInTheDocument();
  expect(screen.queryByLabelText("Invited accounts waiting for setup")).not.toBeInTheDocument();
  fireEvent.click(screen.getByRole("button", { name: "View report" }));
  await screen.findByText("DEACTIVATED");
  expect(screen.queryByText("Invited, setup pending")).not.toBeInTheDocument();
  expect(userReportApi.summary).toHaveBeenCalledWith("USER_ACCOUNT_OVERVIEW", expect.any(Object), expect.any(AbortSignal));
});

it("shows onboarding completion, waiting cohorts and follow-up accounts", async () => {
  await show();
  fireEvent.change(screen.getByLabelText("Report"), { target: { value: "USER_ONBOARDING_OVERVIEW" } });
  expect(screen.getByRole("heading", { name: "Setup progress" })).toBeInTheDocument();
  expect(screen.getByRole("button", { name: "Waiting over 7 days" })).toBeInTheDocument();
  expect(screen.getByLabelText("Account setup")).toBeInTheDocument();
  expect(screen.queryByLabelText("Role")).not.toBeInTheDocument();
  expect(screen.queryByRole("group", { name: "Report view" })).not.toBeInTheDocument();
  fireEvent.click(screen.getByRole("button", { name: "View report" }));
  await screen.findByText("Completion rate");
  expect(screen.getAllByText("Setup completed")).toHaveLength(2);
  expect(screen.getByText("Completion rate")).toBeInTheDocument();
  expect(screen.getByText("0–7 days")).toBeInTheDocument();
  expect(screen.getByText("Nov 2026")).toBeInTheDocument();
  expect(screen.getByText("Setup status")).toBeInTheDocument();
  expect(userReportApi.preview).toHaveBeenCalledWith("USER_ONBOARDING_OVERVIEW", expect.any(Object), 0, 20, expect.any(AbortSignal));
  expect(userReportApi.summary).toHaveBeenCalledWith("USER_ONBOARDING_OVERVIEW", expect.any(Object), expect.any(AbortSignal));
});

it("collapses report filters on a narrow viewport and shows the active filter count", async () => {
  Object.defineProperty(window, "innerWidth", { configurable: true, value: 390 });
  const view = await show();
  const disclosure = view.container.querySelector("details.ur-filter-disclosure") as HTMLDetailsElement;
  expect(disclosure).toBeInTheDocument();
  expect(disclosure.open).toBe(false);
  expect(screen.getByText("0 active")).toBeInTheDocument();
  fireEvent.click(screen.getByText("Filters"));
  expect(disclosure.open).toBe(true);
  await screen.findByRole("option", { name: "Training" });
  fireEvent.change(screen.getByLabelText("Department"), { target: { value: "1" } });
  await waitFor(() => expect(screen.getByLabelText("Department")).toHaveValue("1"));
  expect(view.container.querySelector(".ur-filter-count")?.textContent).toBe("1 active");
});

it("applies onboarding aging shortcuts to the matching report only", async () => {
  await show();
  fireEvent.change(screen.getByLabelText("Report"), { target: { value: "USER_ONBOARDING_OVERVIEW" } });
  fireEvent.click(screen.getByRole("button", { name: "Waiting over 7 days" }));
  await waitFor(() => expect(userReportApi.preview).toHaveBeenCalledWith("USER_ONBOARDING_OVERVIEW", expect.objectContaining({ status: "INVITED", setupCompleted: false, setupWaitingOverDays: 7 }), 0, 20, expect.any(AbortSignal)));
});

it("shows lifecycle events as transitions with occurred dates and distinct account counts", async () => {
  vi.mocked(useCurrentAccess).mockReturnValue({ data: { permissionCodes: [...permissions, "USER_LIFECYCLE_REPORT_READ"] }, isLoading: false } as never);
  vi.mocked(userReportApi.operational).mockResolvedValue({
    reportCode: "USER_ACCOUNT_LIFECYCLE", content: [{ eventId: 2, userId: 1, account: "U01", fromStatus: "SUSPENDED", toStatus: "ACTIVE", reason: "Restored", actorId: 7, occurredAt: "2026-12-10T10:00:00" }],
    totalElements: 2, totalUsers: 1, fields: ["eventId", "userId", "account", "fromStatus", "toStatus", "reason", "actorId", "occurredAt"],
    generatedAt: "2026-12-10T10:01:00Z", warnings: ["History starts at rollout; no backfill"]
  });
  await show();
  fireEvent.change(await screen.findByLabelText("Report"), { target: { value: "USER_ACCOUNT_LIFECYCLE" } });
  expect(screen.getByRole("heading", { name: "Account lifecycle history" })).toBeInTheDocument();
  expect(screen.getByLabelText("Transition to status")).toBeInTheDocument();
  expect(screen.getByLabelText("Occurred from")).toBeInTheDocument();
  expect(screen.queryByLabelText("Account setup")).not.toBeInTheDocument();
  expect(screen.getByText(/history starts at rollout/i)).toBeInTheDocument();
  fireEvent.change(screen.getByLabelText("Transition to status"), { target: { value: "ACTIVE" } });
  fireEvent.change(screen.getByLabelText("Occurred from"), { target: { value: "2026-12-10" } });
  fireEvent.click(screen.getByRole("button", { name: "View report" }));
  await screen.findByText("Restored");
  expect(screen.getByText(/2 transition rows; 1 distinct users/)).toBeInTheDocument();
  expect(userReportApi.operational).toHaveBeenCalledWith("USER_ACCOUNT_LIFECYCLE", expect.objectContaining({ status: "ACTIVE", createdFrom: "2026-12-10" }), "", 0, expect.any(AbortSignal));
});

it("shows login history coverage separately from a known account with no successful sign-in", async () => {
  vi.mocked(useCurrentAccess).mockReturnValue({ data: { permissionCodes: [...permissions, "USER_LOGIN_REPORT_READ"] }, isLoading: false } as never);
  vi.mocked(userReportApi.operational).mockResolvedValue({
    reportCode: "USER_LOGIN_ACTIVITY", content: [
      { userId: 4, account: "U04", historyStatus: "UNKNOWN_HISTORY", successfulLogins: 0, failedLogins: 0 },
      { userId: 5, account: "U05", historyStatus: "NO_SUCCESS_RECORDED", successfulLogins: 0, failedLogins: 1 },
    ], totalElements: 2, totalUsers: 2,
    fields: ["userId", "account", "historyStatus", "successfulLogins", "failedLogins"],
    generatedAt: "2026-12-10T00:00:00Z", warnings: ["Refresh excluded; history before rollout is unknown"],
    dailyActivity: [{ activityDate: "2026-12-09", successfulLogins: 3, failedLogins: 1 }]
  });
  await show();
  fireEvent.change(await screen.findByLabelText("Report"), { target: { value: "USER_LOGIN_ACTIVITY" } });
  expect(screen.getByRole("heading", { name: "Login activity" })).toBeInTheDocument();
  expect(screen.getByLabelText("Login activity", { selector: "select" })).toBeInTheDocument();
  expect(screen.queryByLabelText("Account setup")).not.toBeInTheDocument();
  expect(screen.getByText(/history before rollout is marked unknown/i)).toBeInTheDocument();
  fireEvent.change(screen.getByLabelText("Login activity", { selector: "select" }), { target: { value: "NO_SUCCESS" } });
  fireEvent.click(screen.getByRole("button", { name: "View report" }));
  await screen.findByText("History unknown before rollout");
  expect(screen.getByRole("cell", { name: "No successful sign-in since rollout" })).toBeInTheDocument();
  const dailyActivity = screen.getByRole("region", { name: "Daily sign-in counts" });
  expect(dailyActivity).toHaveTextContent("2026-12-09");
  expect(dailyActivity).toHaveTextContent("Failed sign-ins");
  expect(userReportApi.operational).toHaveBeenCalledWith("USER_LOGIN_ACTIVITY", expect.objectContaining({ loginActivityFilter: "NO_SUCCESS" }), "", 0, expect.any(AbortSignal));
});
