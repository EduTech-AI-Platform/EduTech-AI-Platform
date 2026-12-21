import { cleanup, renderHook } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  auth: {
    role: "ADMIN",
    roles: ["ADMIN"],
    email: "department-admin@example.test",
    firstName: "Dept",
    lastName: "Admin",
  },
  access: {
    roleCodes: ["ADMIN"],
    permissionCodes: ["USER_READ", "USER_UPDATE", "USER_CREATE", "SKILL_READ"],
    globalPermissionCodes: [],
    globalOnlyPermissionCodes: ["USER_CREATE"],
    permissionScopes: {
      USER_READ: { global: false, departmentIds: [7, 8] },
      USER_UPDATE: { global: false, departmentIds: [7, 8] },
      USER_CREATE: { global: false, departmentIds: [7, 8] },
      SKILL_READ: { global: false, departmentIds: [] },
    },
    adminWorkspace: "DEPARTMENT",
    roleAssignments: [],
    menuGroups: [],
  },
  roleSwitch: {
    activeRole: "TEACHER",
    viewRole: "TEACHER",
    availableRoles: ["ADMIN", "TEACHER"],
    isPreviewMode: true,
  },
}));

vi.mock("react-redux", () => ({
  useSelector: (selector: (state: { auth: typeof mocks.auth }) => unknown) => selector({ auth: mocks.auth }),
}));
vi.mock("@/shared/auth/context/RoleSwitchContext", () => ({
  useRoleSwitch: () => mocks.roleSwitch,
}));
vi.mock("@/shared/hooks/useCurrentAccess", () => ({
  useCurrentAccess: () => ({ data: mocks.access, isLoading: false, isError: false, refetch: vi.fn() }),
}));
vi.mock("@/shared/auth/dev-auth", () => ({ isDevAuthBypassEnabled: false }));

import { usePermissions } from "@/shared/hooks/usePermissions";

describe("usePermissions scope enforcement", () => {
  beforeEach(() => {
    mocks.access = {
      roleCodes: ["ADMIN"],
      permissionCodes: ["USER_READ", "USER_UPDATE", "USER_CREATE", "SKILL_READ"],
      globalPermissionCodes: [],
      globalOnlyPermissionCodes: ["USER_CREATE"],
      permissionScopes: {
        USER_READ: { global: false, departmentIds: [7, 8] },
        USER_UPDATE: { global: false, departmentIds: [7, 8] },
        USER_CREATE: { global: false, departmentIds: [7, 8] },
        SKILL_READ: { global: false, departmentIds: [] },
      },
      adminWorkspace: "DEPARTMENT",
      roleAssignments: [],
      menuGroups: [],
    };
  });

  afterEach(cleanup);

  it("does not turn a department assignment into global permission during role preview", () => {
    const { result } = renderHook(() => usePermissions());

    expect(result.current.activeRole).toBe("TEACHER");
    expect(result.current.isPreviewMode).toBe(true);
    expect(result.current.hasPermission("USER_READ")).toBe(true);
    expect(result.current.hasPermission("USER_CREATE")).toBe(false);
    expect(result.current.hasGlobalPermission("USER_CREATE")).toBe(false);
    expect(result.current.effectivePermissions).not.toContain("USER_CREATE");
    expect(result.current.user.permissions).not.toContain("USER_CREATE");
  });

  it("allows shared catalog reads and only the assigned department scope", () => {
    const { result } = renderHook(() => usePermissions());

    expect(result.current.hasPermission("SKILL_READ")).toBe(true);
    expect(result.current.canAccessDepartment("USER_READ", 7)).toBe(true);
    expect(result.current.canAccessDepartment("USER_READ", 9)).toBe(false);
  });

  it("recognizes an exact GLOBAL assignment for a global-only permission", () => {
    mocks.access.globalPermissionCodes = ["USER_CREATE"];
    mocks.access.permissionScopes.USER_CREATE = { global: true, departmentIds: [] };

    const { result } = renderHook(() => usePermissions());

    expect(result.current.hasPermission("USER_CREATE")).toBe(true);
    expect(result.current.hasGlobalPermission("USER_CREATE")).toBe(true);
    expect(result.current.effectivePermissions).toContain("USER_CREATE");
    expect(result.current.user.permissions).toContain("USER_CREATE");
  });
});
