import { describe, expect, it } from "vitest";
import { filterAccessibleMenuGroups } from "@/shared/utils/access-menu.utils";
import type { AccessMenuGroupDTO } from "@/shared/types/menu/access-menu";

const groups: AccessMenuGroupDTO[] = [
  {
    id: 1,
    name: "Users",
    modules: [
      { id: 1, title: "User list", url: "/users", requiredPermissionCode: "USER_READ" },
      { id: 2, title: "Assignments", url: "/user-role-assignments", requiredPermissionCode: "USER_ASSIGN_ROLE" },
      { id: 3, title: "Unregistered page", url: "/server-added-page", requiredPermissionCode: "USER_READ" },
    ],
  },
  {
    id: 2,
    name: "Empty after filtering",
    modules: [
      { id: 4, title: "Roles", url: "/roles", requiredPermissionCode: "ROLE_READ" },
    ],
  },
];

describe("filterAccessibleMenuGroups", () => {
  it("filters by permission and refuses routes outside the local component registry", () => {
    const visible = filterAccessibleMenuGroups(
      groups,
      ["user_read"],
      new Set(["/users", "/user-role-assignments", "/roles"]),
    );

    expect(visible).toHaveLength(1);
    expect(visible[0].modules.map((module) => module.url)).toEqual(["/users"]);
  });

  it("keeps entries without a required permission for signed-in users", () => {
    const visible = filterAccessibleMenuGroups(
      [{ id: 3, name: "General", modules: [{ id: 5, title: "Dashboard", url: "/dashboard" }] }],
      [],
      new Set(["/dashboard"]),
    );

    expect(visible[0].modules).toHaveLength(1);
  });

  it("uses the server scope decision for global-only menu entries", () => {
    const visible = filterAccessibleMenuGroups(
      groups,
      ["USER_READ", "USER_ASSIGN_ROLE"],
      new Set(["/users", "/user-role-assignments"]),
      (permissionCode) => permissionCode === "USER_READ",
    );

    expect(visible).toHaveLength(1);
    expect(visible[0].modules.map((module) => module.url)).toEqual(["/users"]);
  });
});
