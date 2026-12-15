import { render, screen } from "@testing-library/react";
import type { ReactNode } from "react";
import { describe, expect, it, vi } from "vitest";
import { ProTable } from "./ProTable";

vi.mock("@/shared/components/PermissionGate", () => ({
  PermissionGate: ({ children }: { children: ReactNode }) => children,
}));

const makeTable = (overrides: Record<string, unknown> = {}) => ({
  schema: {
    entityName: "user",
    idField: "id",
    fields: [
      { name: "name", label: "Name", type: "text", visible: true },
    ],
  },
  visibleFields: [{ name: "name", label: "Name", type: "text", visible: true }],
  data: Array.from({ length: 10 }, (_, idx) => ({ id: idx + 1, name: `Row ${idx + 1}` })),
  total: 25,
  page: 0,
  size: 10,
  loading: false,
  isFetching: false,
  selected: [],
  setSelected: vi.fn(),
  setPage: vi.fn(),
  setSize: vi.fn(),
  sortState: [],
  toggleSort: vi.fn(),
  search: "",
  setSearch: vi.fn(),
  filters: {},
  setFilters: vi.fn(),
  columnVisibility: { name: true },
  toggleFieldVisibility: vi.fn(),
  relationOptions: {},
  permission: {
    canRead: true,
    canCreate: true,
    canUpdate: true,
    canDelete: true,
    canImport: false,
    canExport: false,
  },
  openCreate: vi.fn(),
  openEdit: vi.fn(),
  isFormOpen: false,
  setFormOpen: vi.fn(),
  editingRow: null,
  isSubmitting: false,
  fieldErrors: {},
  setFieldErrors: vi.fn(),
  create: vi.fn(),
  update: vi.fn(),
  remove: vi.fn(),
  patchField: vi.fn(),
  ...overrides,
});

describe("ProTable inner scroll and default auto page size", () => {
  it("renders an inner scrollable table container with constrained grid row", () => {
    const table = makeTable();
    const { container } = render(<ProTable table={table} />);

    const root = container.firstElementChild as HTMLElement;
    expect(root.className).toContain("grid-rows-[auto_minmax(0,1fr)_auto]");
    expect(root.className).toContain("min-h-0");

    const tableContainer = container.querySelector('[data-slot="table-container"]') as HTMLElement;
    expect(tableContainer).toBeInTheDocument();
    expect(tableContainer.className).toContain("overflow-auto");
    expect(tableContainer.className).toContain("flex-1");
    expect(tableContainer.className).toContain("min-h-0");
  });

  it("enforces auto page size of 10 rows when autoPageSize is enabled", () => {
    const setSize = vi.fn();
    const table = makeTable({ size: 20, setSize });

    render(<ProTable table={table} />);

    expect(setSize).toHaveBeenCalledWith(10);
    expect(screen.getByText("Auto (10)")).toBeInTheDocument();
  });
});
