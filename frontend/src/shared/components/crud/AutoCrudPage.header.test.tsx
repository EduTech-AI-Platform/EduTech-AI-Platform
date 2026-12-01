import { fireEvent, render, screen, within } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { EntityConfig } from "@/shared/types";
import { AutoCrudPage } from "./AutoCrudPage";
const fixture = vi.hoisted(() => ({ role: "ADMIN", openCreate: vi.fn() }));
vi.mock("@/shared/components/layout/MainLayout", () => ({ MainLayout: ({ children }: { children: React.ReactNode }) => <main>{children}</main> }));
vi.mock("@/shared/hooks/usePermissions", () => ({ usePermissions: () => ({ activeRole: fixture.role }) }));
vi.mock("@/shared/components/PermissionGate", () => ({ PermissionGate: ({ children }: { children: React.ReactNode }) => children }));
vi.mock("@/shared/components/datatable/hook/useProTable", () => ({ useProTable: () => ({ openCreate: fixture.openCreate,
    permission: { canRead: true, canCreate: true, canUpdate: true, canDelete: true, canImport: false, canExport: true, keys: { create: "USER_CREATE" } } }) }));
vi.mock("@/shared/components/datatable/ProTable", () => ({ ProTable: ({ headerActions, leadingActions }: { headerActions?: React.ReactNode; leadingActions?: React.ReactNode }) => <div role="region" aria-label="User table">{leadingActions}{headerActions}</div> }));
const entity = { name: "User", path: "/users", api: {}, schema: { entityName: "user", idField: "id", fields: [] },
    page: { title: "Users", description: "Manage accounts." }, extraHeaderActions: <button>Import users</button> } satisfies EntityConfig;
describe("Opt-in management page header", () => {
    beforeEach(() => { fixture.role = "ADMIN"; vi.clearAllMocks(); });
    it("places each action once in the page header and preserves its handler", () => {
        render(<MemoryRouter><AutoCrudPage entity={entity} /></MemoryRouter>);
        expect(screen.getByRole("heading", { name: "Users", level: 1 })).toBeInTheDocument();
        expect(screen.getAllByRole("button", { name: "Create" })).toHaveLength(1);
        expect(screen.getAllByRole("button", { name: "Import users" })).toHaveLength(1);
        fireEvent.click(screen.getByRole("button", { name: "Create" }));
        expect(fixture.openCreate).toHaveBeenCalledOnce();
    });
    it("places opted-in User Management actions in the table without duplicating header buttons", () => {
        const { container } = render(<MemoryRouter><AutoCrudPage entity={{ ...entity, page: { ...entity.page, actionsPlacement: "toolbar" } }} /></MemoryRouter>);
        const table = within(screen.getByRole("region", { name: "User table" }));
        expect(table.getByRole("button", { name: "Create" })).toBeInTheDocument();
        expect(table.getByRole("button", { name: "Import users" })).toBeInTheDocument();
        expect(container.querySelector(".app-page-header")).not.toContainElement(screen.getByRole("button", { name: "Create" }));
        expect(screen.getAllByRole("button", { name: "Create" })).toHaveLength(1);
        fireEvent.click(table.getByRole("button", { name: "Create" }));
        expect(fixture.openCreate).toHaveBeenCalledOnce();
    });
    it("leaves Instructor/Student rendering and unconfigured modules unchanged", () => {
        fixture.role = "INSTRUCTOR";
        const first = render(<MemoryRouter><AutoCrudPage entity={entity} /></MemoryRouter>);
        expect(screen.queryByRole("heading", { name: "Users" })).not.toBeInTheDocument();
        first.unmount(); fixture.role = "ADMIN";
        render(<MemoryRouter><AutoCrudPage entity={{ ...entity, page: undefined }} /></MemoryRouter>);
        expect(screen.queryByRole("heading", { name: "Users" })).not.toBeInTheDocument();
        expect(screen.getByRole("region", { name: "User table" })).toContainElement(screen.getByRole("button", { name: "Create" }));
    });
});
