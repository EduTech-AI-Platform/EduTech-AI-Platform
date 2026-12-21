import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { UserSessionsAction } from "./UserSessionsAction";
import { useCurrentAccess } from "@/shared/hooks/useCurrentAccess";
import { userSessionApi } from "@/features/usermanagement/api/user-session.api";
import type { UserDTO } from "@/features/usermanagement/types";

vi.mock("@/shared/hooks/useCurrentAccess", () => ({ useCurrentAccess: vi.fn() }));
vi.mock("@/features/usermanagement/api/user-session.api", () => ({ userSessionApi: { list: vi.fn(), revoke: vi.fn() } }));
vi.mock("sonner", () => ({ toast: { success: vi.fn(), error: vi.fn() } }));
const user = { id: 2, email: "target@example.com", departmentIds: [11] } as unknown as UserDTO;
function access(role = "ADMIN", scope = "GLOBAL", globalPermissions = ["USER_SESSION_READ", "USER_SESSION_REVOKE"], permissions = globalPermissions) {
  vi.mocked(useCurrentAccess).mockReturnValue({ data: {
    roleAssignments: [{ roleCode: role, scopeType: scope }],
    permissionCodes: permissions,
    globalPermissionCodes: globalPermissions,
    permissionScopes: scope === "DEPARTMENT" ? {
      USER_SESSION_READ: { global: false, departmentIds: [10, 11] },
      USER_SESSION_REVOKE: { global: false, departmentIds: [10, 11] },
    } : {},
  } } as never);
}
function mount(detailed = false) {
  render(<QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } })}><UserSessionsAction user={user} detailed={detailed} /></QueryClientProvider>);
}
beforeEach(() => {
  vi.clearAllMocks(); access();
  vi.mocked(userSessionApi.list).mockResolvedValue([{ id: 7, deviceInfo: "Chrome", ipAddress: "127.0.0.1", createdAt: "2026-10-26T10:00:00", expiryDate: "2026-10-27T10:00:00Z" }]);
  vi.mocked(userSessionApi.revoke).mockResolvedValue();
});
describe("Administrator sessions", () => {
  it("explains the detailed action without fetching sessions before it is opened", async () => {
    mount(true);
    expect(screen.getByText("Login sessions")).toBeInTheDocument();
    expect(screen.getByText("View signed-in devices and revoke sessions.")).toBeInTheDocument();
    expect(userSessionApi.list).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: /Manage sessions/ }));
    await screen.findByRole("dialog", { name: "Login sessions" });
    await screen.findByText("Chrome");
  });
  it("allows department administrators to manage sessions for in-scope users", async () => {
    access("ADMIN", "DEPARTMENT", [], ["USER_SESSION_READ", "USER_SESSION_REVOKE"]); mount();
    fireEvent.click(screen.getByRole("button", { name: /Manage sessions/ }));
    await screen.findByText("Chrome");
    expect(screen.getByRole("button", { name: "Revoke" })).toBeInTheDocument();
  });
  it("hides scoped session actions for a user outside the department subtree", () => {
    access("ADMIN", "DEPARTMENT", [], ["USER_SESSION_READ", "USER_SESSION_REVOKE"]);
    render(<QueryClientProvider client={new QueryClient()}><UserSessionsAction user={{ ...user, departmentIds: [99] }} /></QueryClientProvider>);
    expect(screen.queryByRole("button", { name: /Manage sessions/ })).not.toBeInTheDocument();
  });
  it("uses the exact global permission without requiring an ADMIN role", () => {
    access("SECURITY_MANAGER", "GLOBAL", ["USER_SESSION_READ"]); mount();
    expect(screen.getByRole("button", { name: /Manage sessions/ })).toBeInTheDocument();
  });
  it("does not infer session access from the ADMIN role", () => {
    access("ADMIN", "GLOBAL", []); mount();
    expect(screen.queryByRole("button", { name: /Manage sessions/ })).not.toBeInTheDocument();
  });
  it("requires an explicit reason and confirmation before revoking the selected session", async () => {
    mount(); fireEvent.click(screen.getByRole("button", { name: /Manage sessions/ }));
    await screen.findByText("Chrome"); fireEvent.click(screen.getByRole("button", { name: "Revoke" }));
    expect(screen.getByRole("button", { name: "Confirm revocation" })).toBeDisabled();
    fireEvent.change(screen.getByLabelText("Reason (required)"), { target: { value: " Lost device " } });
    fireEvent.click(screen.getByRole("button", { name: "Confirm revocation" }));
    await waitFor(() => expect(userSessionApi.revoke).toHaveBeenCalledWith(2, 7, "Lost device"));
    await waitFor(() => expect(userSessionApi.list).toHaveBeenCalledTimes(2));
  });
  it("supports revoke all and shows an empty state after refetch", async () => {
    mount(); fireEvent.click(screen.getByRole("button", { name: /Manage sessions/ }));
    await screen.findByText("Chrome"); fireEvent.click(screen.getByRole("button", { name: "Revoke all sessions" }));
    fireEvent.change(screen.getByLabelText("Reason (required)"), { target: { value: "Account review" } });
    vi.mocked(userSessionApi.list).mockResolvedValue([]);
    fireEvent.click(screen.getByRole("button", { name: "Confirm revocation" }));
    await waitFor(() => expect(userSessionApi.revoke).toHaveBeenCalledWith(2, null, "Account review"));
    await screen.findByText("No active sessions.");
  });
  it("read-only permission cannot revoke", async () => {
    access("ADMIN", "GLOBAL", ["USER_SESSION_READ"]); mount();
    fireEvent.click(screen.getByRole("button", { name: /Manage sessions/ })); await screen.findByText("Chrome");
    expect(screen.queryByRole("button", { name: "Revoke" })).not.toBeInTheDocument();
  });
});
