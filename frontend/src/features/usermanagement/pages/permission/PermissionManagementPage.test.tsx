import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";
import PermissionManagementPage from "./PermissionManagementPage";
import { entityConfig } from "@/features/usermanagement/crud-configs/permission.config";

const api = vi.hoisted(() => ({
  getCatalog: vi.fn(),
  getPermissionPage: vi.fn(),
  getUserPage: vi.fn(),
}));

vi.mock("@/features/usermanagement/api", () => ({
  permissionApi: {
    getPage: api.getPermissionPage,
    getById: vi.fn(),
    create: vi.fn(),
    update: vi.fn(),
    delete: vi.fn(),
    import: vi.fn(),
    export: vi.fn(),
  },
  permissionCatalogApi: { getCatalog: api.getCatalog },
  userApi: { getPage: api.getUserPage },
}));

vi.mock("@/shared/hooks/usePermissions", () => ({
  usePermissions: () => ({ activeRole: "ADMIN", hasPermission: () => true }),
}));

vi.mock("@/shared/components/layout/MainLayout", () => ({
  MainLayout: ({ children }: { children: React.ReactNode }) => <main>{children}</main>,
}));

vi.mock("@/shared/components/datatable/ProTable", () => ({
  ProTable: () => <div data-testid="permission-table" />,
}));

vi.mock("@/shared/components/PermissionGate", () => ({
  PermissionGate: ({ children }: { children: React.ReactNode }) => children,
}));

function renderPage() {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false, gcTime: 0 } },
  });

  return render(
    <QueryClientProvider client={queryClient}>
      <MemoryRouter>
        <PermissionManagementPage />
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

describe("PermissionManagementPage", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    api.getCatalog.mockReturnValue(new Promise(() => undefined));
    api.getPermissionPage.mockReturnValue(new Promise(() => undefined));
    api.getUserPage.mockResolvedValue({ content: [], totalElements: 0 });
  });

  it("declares the Status field exactly once", () => {
    expect(entityConfig.schema.fields.filter((field) => field.name === "isActive")).toHaveLength(1);
  });

  it("loads the permission table while the catalog request is still pending", async () => {
    renderPage();

    await waitFor(() => {
      expect(api.getCatalog).toHaveBeenCalledOnce();
      expect(api.getPermissionPage).toHaveBeenCalledOnce();
    });
  });

  it("does not fetch audit users while the audit columns are hidden", async () => {
    renderPage();

    await waitFor(() => expect(api.getPermissionPage).toHaveBeenCalledOnce());
    expect(api.getUserPage).not.toHaveBeenCalled();
  });
});
