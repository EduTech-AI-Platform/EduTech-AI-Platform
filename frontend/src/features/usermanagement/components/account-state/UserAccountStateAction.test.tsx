import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { UserAccountStateAction } from "./UserAccountStateAction";
import { userAccountStateApi } from "@/features/usermanagement/api/user-account-state.api";
import { useCurrentAccess } from "@/shared/hooks/useCurrentAccess";
import type { UserDTO } from "@/features/usermanagement/types/user";

vi.mock("@/shared/hooks/useCurrentAccess", () => ({ useCurrentAccess: vi.fn() }));
vi.mock("@/features/usermanagement/api/user-account-state.api", () => ({ userAccountStateApi: { transition: vi.fn() } }));
vi.mock("react-redux", () => ({ useSelector: (select: (state: unknown) => unknown) => select({ auth: { email: "admin@example.com" } }) }));
vi.mock("sonner", () => ({ toast: { success: vi.fn(), error: vi.fn() } }));
const target: UserDTO = { id: 2, email: "user@example.com", status: "ACTIVE", isActive: true, departmentIds: [11], accountSetupCompletedAt: "2026-10-27T00:00:00Z" };
function access(scope = "GLOBAL", permissions = ["USER_SUSPEND", "USER_DEACTIVATE", "USER_REACTIVATE"], role = "ADMIN", assignedPermissions = permissions) {
  vi.mocked(useCurrentAccess).mockReturnValue({ data: {
    roleAssignments: [{ roleCode: role, scopeType: scope }],
    permissionCodes: assignedPermissions,
    globalPermissionCodes: permissions,
    permissionScopes: scope === "DEPARTMENT" ? {
      USER_SUSPEND: { global: false, departmentIds: [10, 11] },
      USER_REACTIVATE: { global: false, departmentIds: [10, 11] },
      USER_DEACTIVATE: { global: false, departmentIds: [10, 11] },
    } : {},
  } } as never);
}
function mount(user = target, detailed = false, directAction?: "deactivate") {
  const cache = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } });
  render(<QueryClientProvider client={cache}><UserAccountStateAction user={user} detailed={detailed} directAction={directAction} /></QueryClientProvider>);
  return cache;
}
beforeEach(() => { vi.clearAllMocks(); access(); vi.mocked(userAccountStateApi.transition).mockResolvedValue(); });
describe("account lifecycle actions", () => {
  it("opens direct deactivation and requires a reason before calling the lifecycle API", async () => {
    mount(target, false, "deactivate");
    fireEvent.click(screen.getByRole("button", { name: "Deactivate account for user@example.com" }));
    expect(screen.getByLabelText("Reason (required)")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Confirm: Deactivate account" })).toBeDisabled();
    expect(userAccountStateApi.transition).not.toHaveBeenCalled();
    fireEvent.change(screen.getByLabelText("Reason (required)"), { target: { value: " Left company " } });
    fireEvent.click(screen.getByRole("button", { name: "Confirm: Deactivate account" }));
    await waitFor(() => expect(userAccountStateApi.transition).toHaveBeenCalledWith(2, "deactivate", { expectedStatus: "ACTIVE", reason: "Left company" }));
  });
  it("cancels direct deactivation without a request", async () => {
    mount(target, false, "deactivate");
    fireEvent.click(screen.getByRole("button", { name: /Deactivate account for/ }));
    fireEvent.click(screen.getByRole("button", { name: "Cancel" }));
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
    expect(userAccountStateApi.transition).not.toHaveBeenCalled();
  });
  it("does not offer direct deactivation with only suspend permission", () => {
    access("GLOBAL", ["USER_SUSPEND"]);
    mount(target, false, "deactivate");
    expect(screen.queryByRole("button")).not.toBeInTheDocument();
  });
  it.each(["INVITED", "DEACTIVATED"] as const)("hides direct deactivation for %s accounts", status => {
    mount({ ...target, status }, false, "deactivate");
    expect(screen.queryByRole("button")).not.toBeInTheDocument();
  });
  it("explains the detailed account action without changing state when opened", () => {
    mount(target, true);
    expect(screen.getByText("Account status")).toBeInTheDocument();
    expect(screen.getByText("Suspend, deactivate or restore account access.")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: /Manage account state/ }));
    expect(screen.getByRole("dialog", { name: "Account state" })).toBeInTheDocument();
    expect(userAccountStateApi.transition).not.toHaveBeenCalled();
  });
  it("requires a reason and submits the expected state, then refreshes the list", async () => {
    const cache = mount(); const invalidate = vi.spyOn(cache, "invalidateQueries");
    fireEvent.click(screen.getByRole("button", { name: /Manage account state/ }));
    fireEvent.click(screen.getByRole("button", { name: "Suspend account" }));
    expect(screen.getByRole("button", { name: "Confirm: Suspend account" })).toBeDisabled();
    fireEvent.change(screen.getByLabelText("Reason (required)"), { target: { value: " Investigation " } });
    fireEvent.click(screen.getByRole("button", { name: "Confirm: Suspend account" }));
    await waitFor(() => expect(userAccountStateApi.transition).toHaveBeenCalledWith(2, "suspend", { expectedStatus: "ACTIVE", reason: "Investigation" }));
    await waitFor(() => expect(invalidate).toHaveBeenCalledWith({ queryKey: ["user"] }));
  });
  it("shows scoped suspend for an in-scope account but never offers scoped deactivate", () => {
    access("DEPARTMENT", [], "ADMIN", ["USER_SUSPEND", "USER_REACTIVATE"]);
    mount();
    fireEvent.click(screen.getByRole("button", { name: /Manage account state/ }));
    expect(screen.getByRole("button", { name: "Suspend account" })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Deactivate account" })).not.toBeInTheDocument();
  });
  it("hides scoped actions for out-of-scope or deactivated accounts", () => {
    access("DEPARTMENT", [], "ADMIN", ["USER_SUSPEND", "USER_REACTIVATE"]);
    const view = mount({ ...target, departmentIds: [99] });
    expect(screen.queryByRole("button", { name: /Manage account state/ })).not.toBeInTheDocument();
    view.unmount();
    mount({ ...target, status: "DEACTIVATED", isActive: false });
    expect(screen.queryByRole("button", { name: /Manage account state/ })).not.toBeInTheDocument();
  });
  it("still hides actions when the user has no permissions", () => {
    access("GLOBAL", []); mount(); expect(screen.queryByRole("button")).not.toBeInTheDocument();
  });
  it("uses exact global lifecycle permissions without requiring an ADMIN role", () => {
    access("GLOBAL", ["USER_DEACTIVATE"], "SECURITY_MANAGER");
    mount(target, false, "deactivate");
    expect(screen.getByRole("button", { name: "Deactivate account for user@example.com" })).toBeInTheDocument();
  });
  it("prevents own-account disabling and bypassing invitation setup", () => {
    const view = mount({ ...target, email: "admin@example.com" }); expect(screen.queryByRole("button")).not.toBeInTheDocument(); view.unmount();
    mount({ ...target, status: "INVITED", accountSetupCompletedAt: null, isActive: false }); expect(screen.queryByRole("button")).not.toBeInTheDocument();
  });
  it("reactivates only previously set up suspended or deactivated users", async () => {
    mount({ ...target, status: "DEACTIVATED", isActive: false });
    fireEvent.click(screen.getByRole("button", { name: /Manage account state/ }));
    expect(screen.queryByRole("button", { name: "Suspend account" })).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Reactivate account" }));
    fireEvent.change(screen.getByLabelText("Reason (required)"), { target: { value: "Rehired" } });
    fireEvent.click(screen.getByRole("button", { name: "Confirm: Reactivate account" }));
    await waitFor(() => expect(userAccountStateApi.transition).toHaveBeenCalledWith(2, "reactivate", { expectedStatus: "DEACTIVATED", reason: "Rehired" }));
  });
  it("shows conflict feedback and retains the entered reason", async () => {
    vi.mocked(userAccountStateApi.transition).mockRejectedValue({ isAxiosError: true, response: { status: 409, data: { message: "Account state changed. Refresh the user and try again." } } });
    mount(); fireEvent.click(screen.getByRole("button", { name: /Manage account state/ }));
    fireEvent.click(screen.getByRole("button", { name: "Deactivate account" }));
    fireEvent.change(screen.getByLabelText("Reason (required)"), { target: { value: "Left company" } });
    fireEvent.click(screen.getByRole("button", { name: "Confirm: Deactivate account" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("Account state changed");
    expect(screen.getByLabelText("Reason (required)")).toHaveValue("Left company");
  });
});
