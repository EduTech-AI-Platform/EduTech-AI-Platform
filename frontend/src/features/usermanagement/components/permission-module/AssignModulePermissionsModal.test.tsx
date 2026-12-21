import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { PermissionDTO } from "@/features/usermanagement/types/permission";
import type { PermissionModuleDTO } from "@/features/usermanagement/types/permission-module";
import { permissionModuleApi } from "@/features/usermanagement/api/permission-module.api";
import { AssignModulePermissionsModal } from "./AssignModulePermissionsModal";

vi.mock("@/features/usermanagement/api/permission-module.api", () => ({
  permissionModuleApi: {
    getPermissions: vi.fn(),
    getAssignablePermissions: vi.fn(),
    assignPermissions: vi.fn(),
    unassignPermissions: vi.fn(),
  },
}));

const module: PermissionModuleDTO = { id: 3, code: "USER_MANAGEMENT", name: "User Management", isActive: true };
const unassigned: PermissionDTO = { id: 10, code: "USER_READ", resource: "USER", action: "READ", name: "Read users" };
const anotherUnassigned: PermissionDTO = { id: 11, code: "USER_UPDATE", resource: "USER", action: "UPDATE", name: "Update users" };
const assigned: PermissionDTO = { id: 12, code: "ROLE_READ", resource: "ROLE", action: "READ", name: "Read roles", moduleCode: "RBAC" };

function page(content: PermissionDTO[]) {
  return {
    content,
    items: content,
    page: 0,
    size: 10,
    totalPages: 1,
    totalElements: content.length,
    hasNext: false,
    hasPrevious: false,
  };
}

function renderModal(client = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } })) {
  return {
    client,
    ...render(
      <QueryClientProvider client={client}>
        <AssignModulePermissionsModal module={module} open onOpenChange={vi.fn()} />
      </QueryClientProvider>,
    ),
  };
}

describe("AssignModulePermissionsModal", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(permissionModuleApi.getAssignablePermissions).mockImplementation(async (_id, params) =>
      page(params.unassignedOnly ? [unassigned, anotherUnassigned] : [unassigned, anotherUnassigned, assigned]) as never,
    );
    vi.mocked(permissionModuleApi.getPermissions).mockResolvedValue(page([assigned]) as never);
    vi.mocked(permissionModuleApi.assignPermissions).mockResolvedValue({} as never);
    vi.mocked(permissionModuleApi.unassignPermissions).mockResolvedValue({} as never);
  });

  it("starts in Add Permissions and requests only unassigned codes", async () => {
    renderModal();

    expect(await screen.findByText("USER_READ")).toBeInTheDocument();
    expect(permissionModuleApi.getAssignablePermissions).toHaveBeenCalledWith(3, {
      search: "",
      unassignedOnly: true,
      page: 0,
      size: 10,
    });
  });

  it("assigns selected permissions and invalidates module and permission caches", async () => {
    const client = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } });
    const invalidate = vi.spyOn(client, "invalidateQueries");
    renderModal(client);

    fireEvent.click(await screen.findByRole("checkbox", { name: "Select USER_READ" }));
    fireEvent.click(screen.getByRole("checkbox", { name: "Select USER_UPDATE" }));
    fireEvent.click(screen.getByRole("button", { name: "Assign Selected (2)" }));

    await waitFor(() => expect(permissionModuleApi.assignPermissions).toHaveBeenCalledWith(3, [10, 11]));
    for (const key of ["permission-module", "permission-catalog", "permission", "permission-matrix"]) {
      expect(invalidate).toHaveBeenCalledWith(expect.objectContaining({ queryKey: [key] }));
    }
  });

  it("can include permissions from other modules and shows their current module", async () => {
    renderModal();

    await screen.findByText("USER_READ");
    fireEvent.click(screen.getByRole("checkbox", { name: "Include permissions from other modules" }));

    await waitFor(() => expect(permissionModuleApi.getAssignablePermissions).toHaveBeenCalledWith(3, {
      search: "",
      unassignedOnly: false,
      page: 0,
      size: 10,
    }));
    expect(await screen.findByText("RBAC")).toBeInTheDocument();
  });

  it("loads assigned codes and unassigns selected permissions", async () => {
    renderModal();

    fireEvent.mouseDown(screen.getByRole("tab", { name: /Assigned/ }), { button: 0 });
    await waitFor(() => expect(permissionModuleApi.getPermissions).toHaveBeenCalled());
    fireEvent.click(await screen.findByRole("checkbox", { name: "Select ROLE_READ" }));
    fireEvent.click(screen.getByRole("button", { name: "Unassign Selected (1)" }));

    await waitFor(() => expect(permissionModuleApi.getPermissions).toHaveBeenCalledWith(3, {
      search: "",
      page: 0,
      size: 10,
    }));
    expect(permissionModuleApi.unassignPermissions).toHaveBeenCalledWith(3, [12]);
  });
});
