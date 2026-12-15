import { render, screen } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";
import PermissionModuleManagementPage from "./PermissionModuleManagementPage";
import { useCurrentAccess } from "@/shared/hooks/useCurrentAccess";

vi.mock("@/shared/hooks/useCurrentAccess", () => ({ useCurrentAccess: vi.fn() }));
vi.mock("@/shared/auth/dev-auth", () => ({ isDevAuthBypassEnabled: false }));
vi.mock("@/shared/components/crud/AutoCrudPage", () => ({
  AutoCrudPage: () => <div>Permission module records</div>,
}));

describe("PermissionModuleManagementPage", () => {
  beforeEach(() => vi.clearAllMocks());

  it("renders CRUD only when module read is global", () => {
    vi.mocked(useCurrentAccess).mockReturnValue({
      data: { globalPermissionCodes: ["PERMISSION_MODULE_READ"] },
      isLoading: false,
    } as never);

    render(
      <MemoryRouter initialEntries={["/permission-modules"]}>
        <PermissionModuleManagementPage />
      </MemoryRouter>,
    );

    expect(screen.getByText("Permission module records")).toBeInTheDocument();
  });

  it("routes department-only module permission to the access-denied screen", async () => {
    vi.mocked(useCurrentAccess).mockReturnValue({
      data: { globalPermissionCodes: [], permissionCodes: ["PERMISSION_MODULE_READ"] },
      isLoading: false,
    } as never);

    render(
      <MemoryRouter initialEntries={["/permission-modules"]}>
        <Routes>
          <Route path="/permission-modules" element={<PermissionModuleManagementPage />} />
          <Route path="/unauthorized" element={<h1>Access denied</h1>} />
        </Routes>
      </MemoryRouter>,
    );

    expect(await screen.findByRole("heading", { name: "Access denied" })).toBeInTheDocument();
    expect(screen.queryByText("Permission module records")).not.toBeInTheDocument();
  });
});
