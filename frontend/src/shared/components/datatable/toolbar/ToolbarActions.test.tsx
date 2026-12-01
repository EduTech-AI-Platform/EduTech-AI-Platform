import type { ReactNode } from "react";
import { fireEvent, render, screen, within } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { ToolbarActions } from "./ToolbarActions";

vi.mock("@/shared/components/PermissionGate", () => ({ PermissionGate: ({ children }: { children: ReactNode }) => children }));
vi.mock("../common/ActionButton", () => ({ default: ({ title, onClick }: { title: string; onClick: () => void }) => <button onClick={onClick}>{title}</button> }));
vi.mock("../dataio/ImportModal", () => ({ ImportModal: ({ open }: { open: boolean }) => open ? <div role="dialog" aria-label="Import data" /> : null }));
vi.mock("../dataio/ExportModal", () => ({ ExportModal: ({ open }: { open: boolean }) => open ? <div role="dialog" aria-label="Export data" /> : null }));
vi.mock("../dataio/ImportResultModal", () => ({ ImportResultModal: () => null }));
vi.mock("../modal/ConfirmDeleteModal", () => ({ ConfirmDeleteModal: () => null }));
const table = { schema: { entityName: "skill" }, permission: { canImport: true, canExport: true, canCreate: true, canDelete: true, keys: {} }, selected: [], openCreate: vi.fn() };

describe("Management table actions", () => {
  it("retains Import, Export, Create order and their handlers", () => {
    render(<ToolbarActions table={table} layout="management" />);
    expect(within(screen.getByRole("group", { name: "Table actions" })).getAllByRole("button").map(button => button.textContent)).toEqual(["Import", "Export", "Create"]);
    fireEvent.click(screen.getByRole("button", { name: "Import" }));
    expect(screen.getByRole("dialog", { name: "Import data" })).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Export" }));
    expect(screen.getByRole("dialog", { name: "Export data" })).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Create" }));
    expect(table.openCreate).toHaveBeenCalledOnce();
  });
  it("places the specialized User import before Export without adding generic import", () => {
    render(<ToolbarActions table={{ ...table, schema: { entityName: "user" } }} layout="management" leadingActions={<button>Import users</button>} headerActions={<button>Create User</button>} />);
    expect(within(screen.getByRole("group", { name: "Table actions" })).getAllByRole("button").map(button => button.textContent)).toEqual(["Import users", "Export", "Create User"]);
    expect(screen.queryByRole("button", { name: /^Import$/ })).not.toBeInTheDocument();
  });
  it("does not introduce actions when permissions deny them", () => {
    render(<ToolbarActions table={{ ...table, permission: { canImport: false, canExport: false, canCreate: false, canDelete: false, keys: {} } }} layout="management" />);
    expect(screen.queryByRole("button")).not.toBeInTheDocument();
  });
  it("preserves legacy custom header actions for other modules", () => {
    render(<ToolbarActions table={table} headerActions={<button>Existing action</button>} />);
    expect(screen.queryByRole("group", { name: "Table actions" })).not.toBeInTheDocument();
    expect(screen.getAllByRole("button").map(button => button.textContent)).toEqual(["Import", "Export", "Existing action"]);
  });
});
