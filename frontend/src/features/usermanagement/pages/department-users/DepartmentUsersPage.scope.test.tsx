import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen } from "@testing-library/react";
import type { ReactNode } from "react";
import { MemoryRouter } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";
import DepartmentUsersPage from "./DepartmentUsersPage";

const mocks = vi.hoisted(() => ({
  getDepartments: vi.fn(),
  globalDepartmentUpdate: false,
}));

vi.mock("@/features/usermanagement/api", () => ({
  departmentApi: { getPage: mocks.getDepartments },
  departmentUserApi: { getDepartmentUsers: vi.fn(), removeUser: vi.fn(), removeUsers: vi.fn() },
}));
vi.mock("@/shared/hooks/usePermissions", () => ({
  usePermissions: () => ({
    user: { email: "manager@example.test" },
    access: { permissionScopes: { USER_READ: { global: false, departmentIds: [7] }, DEPARTMENT_READ: { global: false, departmentIds: [7] } } },
    hasPermission: (permission: string) => ["USER_READ", "USER_UPDATE", "DEPARTMENT_READ"].includes(permission),
    hasGlobalPermission: (permission: string) => permission === "DEPARTMENT_UPDATE" && mocks.globalDepartmentUpdate,
    hasAnyPermission: (permissions: string[]) => permissions.some((permission) => ["USER_READ", "USER_UPDATE", "DEPARTMENT_READ"].includes(permission)),
  }),
}));
vi.mock("@/shared/components/page/PageScaffold", () => ({
  PageScaffold: ({ title, children }: { title: string; children: ReactNode }) => <main><h1>{title}</h1>{children}</main>,
}));
vi.mock("@/shared/components/hierarchy", () => ({
  HierarchySidebar: ({ items, getId, getLabel }: {
    items: Array<{ id: number; name: string }>;
    getId: (item: { id: number; name: string }) => number;
    getLabel: (item: { id: number; name: string }) => string;
  }) => <nav aria-label="Departments">{items.map((item) => <span key={getId(item)}>{getLabel(item)}</span>)}</nav>,
}));
vi.mock("@/shared/components/datatable/hook/useProTable", () => ({
  useProTable: (_api: unknown, schema: { entityName: string }, options: { permissionOverrides: Record<string, boolean> }) => ({
    total: 1,
    data: [],
    selected: [],
    permission: options.permissionOverrides,
    setPage: vi.fn(),
    setSelected: vi.fn(),
    setSearch: vi.fn(),
    openCreate: vi.fn(),
    schema,
  }),
}));
vi.mock("@/shared/components/datatable/ProTable", () => ({
  ProTable: ({ leadingActions, headerActions, renderRowActions }: {
    leadingActions?: ReactNode;
    headerActions?: ReactNode;
    renderRowActions?: (row: { id: number; email: string; membershipType: string }) => ReactNode;
  }) => <section aria-label="Department member actions">{leadingActions}{headerActions}{renderRowActions?.({ id: 21, email: "member@example.test", membershipType: "Primary" })}</section>,
}));
vi.mock("@/features/usermanagement/components/import/UserImportAction", () => ({ UserImportAction: () => null }));
vi.mock("./components/AddDepartmentUsersModal", () => ({ AddDepartmentUsersModal: () => null }));
vi.mock("./components/ConfirmRemoveUserDialog", () => ({ ConfirmRemoveUserDialog: () => null }));

describe("DepartmentUsersPage scoped membership actions", () => {
  beforeEach(() => {
    mocks.globalDepartmentUpdate = false;
    mocks.getDepartments.mockReset().mockResolvedValue({
      content: [{ id: 7, name: "Engineering", code: "ENG", isActive: true, totalUserCount: 1 }],
    });
  });

  it("exposes membership actions when USER_UPDATE is granted in department scope", async () => {
    const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    render(<QueryClientProvider client={queryClient}><MemoryRouter initialEntries={["/department-users?departmentId=7"]}><DepartmentUsersPage /></MemoryRouter></QueryClientProvider>);

    expect(await screen.findByRole("heading", { name: "Engineering" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Add Members/i })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Remove user from this department/i })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /Remove Selected/i })).not.toBeInTheDocument();
  });
});
