import { describe, expect, it } from "vitest";
import { isDepartmentAdminPath, isDepartmentAdminRoutePath } from "@/shared/utils/admin-workspace.utils";

describe("department administrator workspace routes", () => {
  it("keeps the workspace within user management and its reference catalogs", () => {
    expect(isDepartmentAdminPath("/department-dashboard")).toBe(true);
    expect(isDepartmentAdminPath("/users")).toBe(true);
    expect(isDepartmentAdminPath("/users/import")).toBe(true);
    expect(isDepartmentAdminPath("/user-role-assignments")).toBe(true);
    expect(isDepartmentAdminPath("/reference-catalogs")).toBe(true);
    expect(isDepartmentAdminPath("/course-dashboard")).toBe(false);
    expect(isDepartmentAdminPath(undefined)).toBe(false);
  });

  it("allows scoped user creation and profile editing but blocks routes from other modules", () => {
    expect(isDepartmentAdminRoutePath("/profile")).toBe(true);
    expect(isDepartmentAdminRoutePath("/users/:id/edit")).toBe(true);
    expect(isDepartmentAdminRoutePath("/users/create")).toBe(true);
    expect(isDepartmentAdminRoutePath("/users/import")).toBe(true);
    expect(isDepartmentAdminRoutePath("/teacher")).toBe(false);
  });
});
