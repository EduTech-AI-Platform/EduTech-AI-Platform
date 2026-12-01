import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { beforeEach, expect, it, vi } from "vitest";
import UserReportPage from "./UserReportPage";
import { userReportApi } from "../../api/user-report.api";
import { useCurrentAccess } from "@/shared/hooks/useCurrentAccess";

vi.mock("@/shared/hooks/useCurrentAccess", () => ({ useCurrentAccess: vi.fn() }));
vi.mock("react-redux", () => ({ useSelector: (fn: (value: unknown) => unknown) => fn({ auth: { email: "reporter@example.test" } }) }));
vi.mock("@/shared/components/page/PageScaffold", () => ({ PageScaffold: ({ children, title }: { children: React.ReactNode; title: string }) => <main><h1>{title}</h1>{children}</main> }));
vi.mock("../../api/user-report.api", () => ({ userReportApi: { options: vi.fn(), preview: vi.fn(), summary: vi.fn(), export: vi.fn(), history: vi.fn(), download: vi.fn() } }));
vi.mock("sonner", () => ({ toast: { success: vi.fn(), error: vi.fn() } }));
const permissions = ["USER_READ", "USER_EXPORT", "USER_REPORT_READ", "USER_REPORT_EXPORT"];
beforeEach(() => {
  vi.clearAllMocks();
  vi.mocked(useCurrentAccess).mockReturnValue({ data: { permissionCodes: permissions }, isLoading: false } as never);
  vi.mocked(userReportApi.options).mockResolvedValue({ departments: [{ id: 1, label: "Training" }], roles: [] });
  vi.mocked(userReportApi.preview).mockResolvedValue({ content: [{ id: 2, userCode: "U02", email: "report@example.test", status: "DEACTIVATED", departments: ["Training"], roles: [], createdAt: "2026-11-01T10:00:00" }], totalElements: 1, totalPages: 1 } as never);
  vi.mocked(userReportApi.summary).mockResolvedValue({ totalUsers: 1, generatedAt: "2026-11-02T00:00:00Z", statuses: [{ key: "DEACTIVATED", label: "DEACTIVATED", count: 1 }], departments: [{ key: "1", label: "Training", count: 1 }] });
  vi.mocked(userReportApi.history).mockResolvedValue([]);
  vi.mocked(userReportApi.export).mockResolvedValue({ id: 5, state: "QUEUED" } as never);
});
function show() { return render(<QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } })}><UserReportPage /></QueryClientProvider>); }

it("previews deactivated users and exports exactly the applied criteria", async () => {
  show();
  expect(screen.getByRole("button", { name: "Export Excel" })).toBeDisabled();
  fireEvent.change(screen.getByLabelText("Account status"), { target: { value: "DEACTIVATED" } });
  fireEvent.click(screen.getByRole("button", { name: "View report" }));
  await screen.findByText("report@example.test");
  await waitFor(() => expect(screen.getByRole("button", { name: "Export Excel" })).toBeEnabled());
  fireEvent.click(screen.getByRole("button", { name: "Export Excel" }));
  await waitFor(() => expect(userReportApi.export).toHaveBeenCalledWith(expect.objectContaining({ status: "DEACTIVATED" }), "DETAIL", expect.any(String)));
  fireEvent.change(screen.getByLabelText("Search users"), { target: { value: "new filter" } });
  expect(screen.getByRole("button", { name: "Export Excel" })).toBeDisabled();
  expect(screen.getByText(/Filters changed/)).toBeInTheDocument();
});
it("does not issue preview requests for invalid dates", () => {
  show();
  fireEvent.change(screen.getByLabelText("Created from"), { target: { value: "2026-11-02" } });
  fireEvent.change(screen.getByLabelText("Created through"), { target: { value: "2026-11-01" } });
  fireEvent.click(screen.getByRole("button", { name: "View report" }));
  expect(screen.getByRole("alert")).toHaveTextContent("Start date must not be after end date");
  expect(userReportApi.preview).not.toHaveBeenCalled();
});
it("keeps read-only reports accessible while export stays disabled", async () => {
  vi.mocked(useCurrentAccess).mockReturnValue({ data: { permissionCodes: ["USER_READ", "USER_REPORT_READ"] }, isLoading: false } as never);
  show(); fireEvent.click(screen.getByRole("button", { name: "View report" }));
  await screen.findByText("report@example.test");
  expect(screen.getByRole("button", { name: "Export Excel" })).toBeDisabled();
});
it("does not query reports without explicit read permissions", () => {
  vi.mocked(useCurrentAccess).mockReturnValue({ data: { permissionCodes: ["USER_READ"] }, isLoading: false } as never);
  show();
  expect(screen.getByRole("alert")).toHaveTextContent("USER_REPORT_READ");
  expect(userReportApi.preview).not.toHaveBeenCalled(); expect(userReportApi.options).not.toHaveBeenCalled();
});
it("shows expired exports without a download action", async () => {
  vi.mocked(userReportApi.history).mockResolvedValue([{ id: 7, kind: "DETAIL", state: "EXPIRED", criteria: { includeDescendants: true }, createdAt: "2026-11-01T00:00:00Z", rowCount: 1 }] as never);
  show(); await screen.findByText("EXPIRED");
  expect(screen.queryByRole("button", { name: "Download" })).not.toBeInTheDocument();
});
