import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { MemoryRouter } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { userImportApi } from "@/features/usermanagement/api/user-import.api";
import type { UserImportBatch } from "@/features/usermanagement/types/user-import";
import UserImportPage from "@/features/usermanagement/pages/user/UserImportPage";

vi.mock("@/features/usermanagement/api/user-import.api", () => ({
  userImportApi: {
    getOptions: vi.fn(),
    preview: vi.fn(),
    confirm: vi.fn(),
    getBatch: vi.fn(),
    getRecent: vi.fn(),
    downloadTemplate: vi.fn(),
    downloadErrors: vi.fn(),
  },
}));
vi.mock("@/shared/components/layout/MainLayout", () => ({
  MainLayout: ({ children }: { children: React.ReactNode }) => <main>{children}</main>,
}));
vi.mock("sonner", () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

const preview: UserImportBatch = {
  id: 14,
  originalFilename: "new-users.xlsx",
  actor: "admin@example.test",
  status: "PREVIEWED",
  totalRows: 2,
  validRows: 1,
  invalidRows: 1,
  processedRows: 0,
  importedRows: 0,
  failedRows: 0,
  createdAt: "2026-10-23T08:00:00",
  rows: [
    { id: 1, rowNumber: 2, email: "learner@example.test", status: "VALID", errors: [], departmentCodes: ["IT"], userType: "INSTRUCTOR" },
    { id: 2, rowNumber: 3, email: "", status: "INVALID", errors: [{ field: "Email", message: "Email is required" }] },
  ],
};

describe("UserImportPage", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(userImportApi.getOptions).mockResolvedValue({ global: true, departments: [] });
    vi.mocked(userImportApi.getRecent).mockResolvedValue([]);
    vi.mocked(userImportApi.getBatch).mockResolvedValue(preview);
    vi.mocked(userImportApi.preview).mockResolvedValue(preview);
    vi.mocked(userImportApi.confirm).mockResolvedValue({ ...preview, status: "QUEUED" });
  });

  it("previews errors, confirms only valid rows, and displays the queued batch", async () => {
    const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    render(
      <QueryClientProvider client={queryClient}>
        <MemoryRouter><UserImportPage /></MemoryRouter>
      </QueryClientProvider>,
    );

    const file = new File(["xlsx"], "new-users.xlsx", { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" });
    fireEvent.change(screen.getByLabelText(/select a workbook/i), { target: { files: [file] } });
    await waitFor(() => expect(screen.getByRole("button", { name: "Preview workbook" })).toBeEnabled());
    fireEvent.click(screen.getByRole("button", { name: "Preview workbook" }));

    expect(await screen.findByText("Email: Email is required")).toBeInTheDocument();
    expect(screen.getByRole("columnheader", { name: "User Type" })).toBeInTheDocument();
    expect(screen.getByText("INSTRUCTOR")).toBeInTheDocument();
    expect(screen.getByText(/Confirming imports 1 valid rows/)).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Confirm valid rows" }));

    await waitFor(() => expect(userImportApi.confirm).toHaveBeenCalledWith(14));
    expect(await screen.findByText("QUEUED")).toBeInTheDocument();
  });
  it("imports into the selected department and shows department membership in preview", async () => {
    vi.mocked(userImportApi.getOptions).mockResolvedValue({ global: false, departments: [{ id: 11, code: "IT", name: "Engineering" }] });
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    render(<QueryClientProvider client={client}><MemoryRouter initialEntries={["/users/import?departmentId=11"]}><UserImportPage /></MemoryRouter></QueryClientProvider>);
    expect(await screen.findByText(/Blank Department Codes default to this department/)).toBeInTheDocument();
    expect(screen.getByText(/Import does not send invitation emails/)).toBeInTheDocument();
    const file = new File(["xlsx"], "new-users.xlsx");
    fireEvent.change(screen.getByLabelText(/select a workbook/i), { target: { files: [file] } });
    await waitFor(() => expect(screen.getByRole("button", { name: "Preview workbook" })).toBeEnabled());
    fireEvent.click(screen.getByRole("button", { name: "Preview workbook" }));
    await waitFor(() => expect(userImportApi.preview).toHaveBeenCalledWith(file, 11));
    expect(await screen.findByRole("cell", { name: "IT" })).toBeInTheDocument();
  });

  it("blocks upload when the selected department is inactive", async () => {
    vi.mocked(userImportApi.getOptions).mockResolvedValue({ global: false, departments: [{ id: 12, code: "HR", name: "HR" }] });
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    render(<QueryClientProvider client={client}><MemoryRouter initialEntries={["/users/import?departmentId=11"]}><UserImportPage /></MemoryRouter></QueryClientProvider>);
    expect(await screen.findByRole("alert")).toHaveTextContent("unavailable or inactive");
    fireEvent.change(screen.getByLabelText(/select a workbook/i), { target: { files: [new File(["xlsx"], "new-users.xlsx")] } });
    expect(screen.getByRole("button", { name: "Preview workbook" })).toBeDisabled();
    expect(userImportApi.preview).not.toHaveBeenCalled();
  });

  it("shows not-sent invitations and stops polling after batch completion", async () => {
    const complete: UserImportBatch = { ...preview, status: "COMPLETED", processedRows: 1, importedRows: 1,
      rows: [{ ...preview.rows[0], status: "IMPORTED", invitationEmailStatus: "NOT_SENT" }] };
    vi.mocked(userImportApi.getRecent).mockResolvedValue([complete]);
    vi.mocked(userImportApi.getBatch).mockResolvedValue(complete);
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    render(<QueryClientProvider client={client}><MemoryRouter><UserImportPage /></MemoryRouter></QueryClientProvider>);
    fireEvent.click(await screen.findByRole("button", { name: /#14/ }));
    expect(await screen.findByRole("cell", { name: "Not sent" })).toBeInTheDocument();
    expect(screen.queryByText("Updating progress")).not.toBeInTheDocument();
  });
});
