import { render, screen, waitFor } from "@testing-library/react";
import { configureStore } from "@reduxjs/toolkit";
import { Provider } from "react-redux";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { currentAccessApi } from "@/shared/auth/api/access.api";
import { PermissionGate } from "@/shared/components/PermissionGate";
import { RoleSwitchProvider } from "@/shared/auth/context/RoleSwitchContext";
import authReducer, { setLogin } from "@/shared/auth/store/authSlice";

vi.mock("@/shared/auth/api/access.api", () => ({ currentAccessApi: { get: vi.fn() } }));

function renderGate() {
  const store = configureStore({ reducer: { auth: authReducer } });
  store.dispatch(setLogin({
    token: "test-token",
    email: "admin@example.test",
    firstName: "Admin",
    lastName: "User",
    role: "ADMIN",
    roles: ["ADMIN", "TEACHER"],
    permissions: ["USER_DELETE"],
    rolePermissions: { ADMIN: ["USER_DELETE"], TEACHER: ["USER_DELETE"] },
  }));
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });

  return render(
    <Provider store={store}>
      <QueryClientProvider client={queryClient}>
        <RoleSwitchProvider>
          <PermissionGate permission="USER_DELETE">
            <button>Delete user</button>
          </PermissionGate>
        </RoleSwitchProvider>
      </QueryClientProvider>
    </Provider>,
  );
}

describe("PermissionGate", () => {
  beforeEach(() => {
    localStorage.setItem("viewRole", "TEACHER");
    vi.mocked(currentAccessApi.get).mockResolvedValue({
      roleCodes: ["ADMIN"],
      permissionCodes: ["USER_READ"],
      globalPermissionCodes: ["USER_READ"],
      roleAssignments: [],
      menuGroups: [],
    });
  });

  it("never grants access from a simulated role's cached permissions", async () => {
    renderGate();

    await waitFor(() => expect(currentAccessApi.get).toHaveBeenCalled());
    expect(screen.queryByRole("button", { name: "Delete user" })).not.toBeInTheDocument();
  });
});
