import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { toast } from "sonner";
import { departmentApi } from "@/features/usermanagement/api";
import { DepartmentImportAction } from "./DepartmentImportAction";

vi.mock("@/features/usermanagement/api", () => ({ departmentApi: { importToLocation: vi.fn() } }));
vi.mock("@/shared/components/PermissionGate", () => ({ PermissionGate: ({ children }: { children: React.ReactNode }) => <>{children}</> }));
vi.mock("sonner", () => ({ toast: { success: vi.fn(), warning: vi.fn(), error: vi.fn() } }));

function setup(canImport = true) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const invalidate = vi.spyOn(client, "invalidateQueries");
  render(
    <QueryClientProvider client={client}>
      <DepartmentImportAction locationId={42} locationLabel="Ho Chi Minh City (HCM)" canImport={canImport} />
    </QueryClientProvider>,
  );
  return { invalidate };
}

describe("selected location department import", () => {
  beforeEach(() => vi.clearAllMocks());

  it("hides import when the user cannot import", () => {
    setup(false);
    expect(screen.queryByRole("button", { name: "Import departments" })).not.toBeInTheDocument();
  });

  it("identifies the destination and reports rows rejected for a different location", async () => {
    const { invalidate } = setup();
    vi.mocked(departmentApi.importToLocation).mockResolvedValue({
      successCount: 1,
      failureCount: 1,
      errors: [{ rowNumber: 3, message: "Location 'HN' does not match the selected location 'HCM'." }],
    });
    fireEvent.click(screen.getByRole("button", { name: "Import departments" }));
    expect(screen.getByRole("heading", { name: "Import departments into Ho Chi Minh City (HCM)" })).toBeInTheDocument();
    expect(screen.getByText(/Rows with another location are rejected/)).toBeInTheDocument();

    const file = new File(["Location\nHCM\nHN"], "departments.csv", { type: "text/csv" });
    fireEvent.change(document.querySelector('input[type="file"]')!, { target: { files: [file] } });
    fireEvent.click(screen.getByRole("button", { name: "Import File" }));

    await waitFor(() => expect(departmentApi.importToLocation).toHaveBeenCalledWith(file, 42));
    expect(await screen.findByText(/Location 'HN' does not match/)).toBeInTheDocument();
    expect(toast.warning).toHaveBeenCalled();
    expect(toast.success).not.toHaveBeenCalled();
    expect(invalidate).toHaveBeenCalledWith({ queryKey: ["department"] });
  });
});
