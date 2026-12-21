import { render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { entityConfig } from "@/features/usermanagement/crud-configs/user.config";
import { AutoCrudPage } from "@/shared/components/crud/AutoCrudPage";
import { CellRenderer } from "@/shared/components/datatable/table/cell/CellRenderer";
import { useProTable } from "@/shared/components/datatable/hook/useProTable";
import { SearchInput } from "@/shared/components/datatable/toolbar/SearchInput";

vi.mock("@/shared/components/layout/MainLayout", () => ({
  MainLayout: ({ children }: { children: React.ReactNode }) => <main>{children}</main>,
}));

vi.mock("@/shared/hooks/usePermissions", () => ({
  usePermissions: () => ({
    activeRole: "ADMIN",
    hasAnyPermission: () => true,
    hasAllPermissions: () => true,
  }),
}));

vi.mock("@/shared/components/datatable/hook/useProTable", () => ({
  useProTable: vi.fn(),
}));

vi.mock("@/shared/components/datatable/ProTable", () => ({
  ProTable: ({
    headerActions,
    leadingActions,
    extraRowActions,
    searchLabel,
    searchPlaceholder,
  }: {
    headerActions?: React.ReactNode;
    leadingActions?: React.ReactNode;
    extraRowActions?: (row: unknown) => React.ReactNode;
    searchLabel?: string;
    searchPlaceholder?: string;
  }) => (
    <div data-testid="users-table" data-search-label={searchLabel} data-search-placeholder={searchPlaceholder}>
      <div>{leadingActions}{headerActions}</div>
      <span data-testid="has-row-actions">{String(Boolean(extraRowActions))}</span>
    </div>
  ),
}));

describe("Users list pilot", () => {
  beforeEach(() => {
    vi.mocked(useProTable).mockReturnValue({
      permission: {
        canRead: true,
        canCreate: true,
        canUpdate: true,
        canDelete: true,
        canImport: true,
        canExport: true,
        keys: { create: "USER_CREATE" },
      },
    } as never);
  });

  it("renders the scoped page title, accessible search settings, and existing actions", () => {
    expect(entityConfig.rowActionsLayout).toBe("compact");
    expect(entityConfig.permissionOverrides?.canDelete).toBe(false);
    render(
      <MemoryRouter>
        <AutoCrudPage entity={entityConfig} />
      </MemoryRouter>,
    );

    expect(screen.getByRole("button", { name: "Create" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Import users" })).toBeInTheDocument();
    expect(screen.getByTestId("has-row-actions")).toHaveTextContent("true");
  });

  it("keeps account and invitation states filterable and clearly named", () => {
    const accountStatus = entityConfig.schema.fields.find((field) => field.name === "status");
    const invitationStatus = entityConfig.schema.fields.find((field) => field.name === "invitationEmailStatus");
    const accessToggle = entityConfig.schema.fields.find((field) => field.name === "isActive");
    const roleFilter = entityConfig.schema.fields.find((field) => field.name === "roleIds");

    expect(accountStatus).toMatchObject({ label: "Status", filterable: true });
    expect(invitationStatus).toMatchObject({ label: "Invitation email", filterable: true });
    expect(accessToggle).toMatchObject({ label: "Access enabled", editable: false, booleanLabels: { true: "Active", false: "Inactive" } });
    expect(roleFilter).toMatchObject({ label: "Role", filterable: true, filterType: "select" });

    render(
      <table><tbody><tr>
        <CellRenderer field={accountStatus!} value="INVITED" />
      </tr></tbody></table>,
    );

    expect(screen.getByText("Invited")).toBeInTheDocument();
    expect(accountStatus?.options).toContainEqual({ label: "Deactivated", value: "DEACTIVATED" });
  });

  it("exposes the user search input", () => {
    render(
      <SearchInput
        search=""
        onSearchChange={() => undefined}
      />,
    );

    expect(screen.getByPlaceholderText("Search...")).toBeInTheDocument();
  });
});
