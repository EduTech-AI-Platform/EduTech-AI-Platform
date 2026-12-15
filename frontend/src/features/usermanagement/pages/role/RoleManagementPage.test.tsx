import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { permissionApi, roleApi } from "@/features/usermanagement/api";
import RoleManagementPage from "@/features/usermanagement/pages/role/RoleManagementPage";

vi.mock("@/features/usermanagement/api", () => ({
  permissionApi: { getMatrixPage: vi.fn() },
  roleApi: { getPage: vi.fn(), update: vi.fn(), create: vi.fn() },
}));
vi.mock("@/shared/components/layout/MainLayout", () => ({
  MainLayout: ({ children }: { children: React.ReactNode }) => <main>{children}</main>,
}));

describe("RoleManagementPage", () => {
  beforeEach(() => {
    vi.mocked(roleApi.getPage).mockResolvedValue({ content: [{ id: 9, name: "TRAINING_ADMIN", permissionIds: [1] }] } as never);
    vi.mocked(permissionApi.getMatrixPage).mockResolvedValue({
      content: [
        { id: 1, code: "USER_READ", moduleCode: "USER_MANAGEMENT", resource: "USER", action: "READ", isActive: true },
        { id: 2, code: "USER_UPDATE", moduleCode: "USER_MANAGEMENT", resource: "USER", action: "UPDATE", isActive: true },
      ],
      totalModules: 1,
      totalPages: 1,
      totalElements: 2,
      page: 0,
      size: 5,
      moduleNames: ["USER_MANAGEMENT"],
    } as never);
    vi.mocked(roleApi.update).mockResolvedValue({ id: 9, name: "TRAINING_ADMIN", permissionIds: [1, 2] } as never);
  });

  it("persists the selected permission IDs through the Role API", async () => {
    const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    render(<QueryClientProvider client={queryClient}><RoleManagementPage /></QueryClientProvider>);

    const updatePermission = await screen.findByRole("checkbox", { name: "TRAINING_ADMIN: USER_UPDATE" });
    await waitFor(() => expect(screen.getByRole("checkbox", { name: "TRAINING_ADMIN: USER_READ" })).toBeChecked());
    fireEvent.click(updatePermission);
    await waitFor(() => expect(updatePermission).toBeChecked());
    expect(screen.getByText("2 selected")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Save permissions" }));

    await waitFor(() => expect(roleApi.update).toHaveBeenCalledWith("9", expect.objectContaining({
      permissionIds: [1, 2],
    })));
  });
});
