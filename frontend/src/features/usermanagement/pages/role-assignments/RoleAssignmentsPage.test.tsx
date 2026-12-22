import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { configureStore } from "@reduxjs/toolkit";
import { Provider } from "react-redux";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { departmentApi, userRoleAssignmentApi } from "@/features/usermanagement/api";
import { currentAccessApi } from "@/shared/auth/api/access.api";
import RoleAssignmentsPage from "@/features/usermanagement/pages/role-assignments/RoleAssignmentsPage";
import { isDepartmentAdminPath } from "@/shared/utils/admin-workspace.utils";
import { validateAssignments } from "@/features/usermanagement/validation/rbac.validation";
import { RoleSwitchProvider } from "@/shared/auth/context/RoleSwitchContext";
import authReducer, { setLogin } from "@/shared/auth/store/authSlice";

vi.mock("@/shared/auth/api/access.api", () => ({ currentAccessApi: { get: vi.fn() } }));
vi.mock("@/features/usermanagement/api", () => ({
  departmentApi: { getTree: vi.fn() },
  userRoleAssignmentApi: {
    getUsers: vi.fn(),
    getRoleOptions: vi.fn(),
    get: vi.fn(),
    replace: vi.fn(),
  },
}));
vi.mock("@/shared/components/layout/MainLayout", () => ({
  MainLayout: ({ children }: { children: React.ReactNode }) => <main>{children}</main>,
}));

describe("RoleAssignmentsPage", () => {
  beforeEach(() => {
    vi.mocked(currentAccessApi.get).mockResolvedValue({
      roleCodes: ["DEPARTMENT_MANAGER"],
      permissionCodes: ["USER_READ", "USER_UPDATE", "USER_ASSIGN_ROLE"],
      globalPermissionCodes: [],
      roleAssignments: [],
      menuGroups: [],
    });
    vi.mocked(userRoleAssignmentApi.getUsers).mockResolvedValue({
      content: [{ id: 101, email: "learner@example.test", firstName: "Learner" }],
    } as never);
    vi.mocked(userRoleAssignmentApi.getRoleOptions).mockResolvedValue([{ id: 5, name: "TRAINEE" }]);
    vi.mocked(userRoleAssignmentApi.get).mockResolvedValue([]);
    vi.mocked(userRoleAssignmentApi.replace).mockResolvedValue([]);
    vi.mocked(departmentApi.getTree).mockResolvedValue([{
      id: 10,
      code: "TRAINING",
      name: "Training",
      children: [{ id: 11, code: "ENGINEERING", name: "Engineering", children: [] }],
    }]);
  });

  it("routes department admins to scoped role assignments and keeps standard roles global", async () => {
    expect(isDepartmentAdminPath("/user-role-assignments")).toBe(true);
    expect(validateAssignments(
      [{ roleId: 5, scopeType: "GLOBAL", departmentId: null }],
      [5],
      [10, 11],
      false,
    )).toEqual({});

    const store = configureStore({ reducer: { auth: authReducer } });
    store.dispatch(setLogin({
      token: "token",
      email: "manager@example.test",
      firstName: "Department",
      lastName: "Manager",
      role: "DEPARTMENT_MANAGER",
      roles: ["DEPARTMENT_MANAGER"],
      permissions: [],
      rolePermissions: {},
    }));
    const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });

    render(
      <Provider store={store}>
        <QueryClientProvider client={queryClient}>
          <RoleSwitchProvider><RoleAssignmentsPage /></RoleSwitchProvider>
        </QueryClientProvider>
      </Provider>,
    );

    expect(userRoleAssignmentApi.getRoleOptions).toHaveBeenCalled();
    fireEvent.click(await screen.findByRole("button", { name: "Add role" }));
    await screen.findByRole("combobox", { name: "Role 1" });
    expect(await screen.findByText(/Standard role.*Global/i)).toBeInTheDocument();
    expect(screen.queryByRole("combobox", { name: "Scope 1" })).not.toBeInTheDocument();
    expect(screen.queryByRole("combobox", { name: "Department 1" })).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Save assignments" }));

    await waitFor(() => expect(userRoleAssignmentApi.replace).toHaveBeenCalledWith("101", [
      { roleId: 5, scopeType: "GLOBAL", departmentId: null },
    ]));
  });

  it("searches users on the server and resets the selected user and page", async () => {
    const matches = { content: [{ id: 202, email: "alex@example.test", firstName: "Alex", lastName: "Nguyen" }], totalPages: 1, totalElements: 1 };
    vi.mocked(userRoleAssignmentApi.getUsers).mockImplementation(async (_pagination, search) =>
      (search ? matches : { content: [{ id: 101, email: "learner@example.test", firstName: "Learner" }], totalPages: 4, totalElements: 80 }) as never,
    );
    const store = configureStore({ reducer: { auth: authReducer } });
    store.dispatch(setLogin({ token: "token", email: "manager@example.test", firstName: "Department", lastName: "Manager", role: "DEPARTMENT_MANAGER", roles: ["DEPARTMENT_MANAGER"], permissions: [], rolePermissions: {} }));
    const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    render(<Provider store={store}><QueryClientProvider client={queryClient}><RoleSwitchProvider><RoleAssignmentsPage /></RoleSwitchProvider></QueryClientProvider></Provider>);

    const search = await screen.findByRole("searchbox", { name: "Search users" });
    fireEvent.change(search, { target: { value: "alex" } });
    await waitFor(() => expect(userRoleAssignmentApi.getUsers).toHaveBeenCalledWith(expect.objectContaining({ page: 0, size: 25 }), "alex"));
    expect(await screen.findByRole("option", { name: /Alex Nguyen — alex@example\.test/ })).toBeInTheDocument();
    expect(screen.getByText("Page 1 of 1")).toBeInTheDocument();
  });

  it("shows an explicit empty state when no user matches the search", async () => {
    vi.mocked(userRoleAssignmentApi.getUsers).mockImplementation(async (_pagination, search) =>
      ({ content: search ? [] : [{ id: 101, email: "learner@example.test", firstName: "Learner" }], totalPages: 1, totalElements: search ? 0 : 1 }) as never,
    );
    const store = configureStore({ reducer: { auth: authReducer } });
    store.dispatch(setLogin({ token: "token", email: "manager@example.test", firstName: "Department", lastName: "Manager", role: "DEPARTMENT_MANAGER", roles: ["DEPARTMENT_MANAGER"], permissions: [], rolePermissions: {} }));
    const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    render(<Provider store={store}><QueryClientProvider client={queryClient}><RoleSwitchProvider><RoleAssignmentsPage /></RoleSwitchProvider></QueryClientProvider></Provider>);

    fireEvent.change(await screen.findByRole("searchbox", { name: "Search users" }), { target: { value: "missing" } });
    expect(await screen.findByText("No users match “missing”.")).toBeInTheDocument();
    expect(screen.getByLabelText("User")).toBeDisabled();
  });
});
