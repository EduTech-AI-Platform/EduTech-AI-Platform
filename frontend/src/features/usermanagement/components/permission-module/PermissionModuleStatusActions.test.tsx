import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { PermissionModuleStatusActions } from "./PermissionModuleStatusActions";
import { permissionModuleApi } from "@/features/usermanagement/api/permission-module.api";
import { useCurrentAccess } from "@/shared/hooks/useCurrentAccess";

vi.mock("@/shared/hooks/useCurrentAccess", () => ({ useCurrentAccess: vi.fn() }));
vi.mock("@/features/usermanagement/api/permission-module.api", () => ({
  permissionModuleApi: { deactivate: vi.fn(), reactivate: vi.fn() },
}));

describe("PermissionModuleStatusActions", () => {
  afterEach(() => vi.unstubAllGlobals());

  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(useCurrentAccess).mockReturnValue({
      data: { globalPermissionCodes: ["PERMISSION_MODULE_DEACTIVATE"] },
    } as never);
    vi.mocked(permissionModuleApi.deactivate).mockResolvedValue({} as never);
    vi.stubGlobal("confirm", vi.fn(() => true));
  });

  it("only exposes and runs deactivation with the global permission", async () => {
    const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    render(
      <QueryClientProvider client={queryClient}>
        <PermissionModuleStatusActions module={{ id: 7, code: "USER_MANAGEMENT", name: "Users", isActive: true }} />
      </QueryClientProvider>,
    );

    fireEvent.click(screen.getByRole("button", { name: "Deactivate module: USER_MANAGEMENT" }));
    await waitFor(() => expect(permissionModuleApi.deactivate).toHaveBeenCalledWith(7));
  });

  it("hides module status actions when the global permission is absent", () => {
    vi.mocked(useCurrentAccess).mockReturnValue({ data: { globalPermissionCodes: [] } } as never);
    const queryClient = new QueryClient();
    render(
      <QueryClientProvider client={queryClient}>
        <PermissionModuleStatusActions module={{ id: 7, code: "USER_MANAGEMENT", name: "Users", isActive: true }} />
      </QueryClientProvider>,
    );
    expect(screen.queryByRole("button")).not.toBeInTheDocument();
  });
});
