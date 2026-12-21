import { describe, expect, it } from "vitest";
import {
  ADMIN_ROLE,
  getHomePathByRole,
  INSTRUCTOR_DASHBOARD_PERMISSION,
  INSTRUCTOR_ROLE,
  resolveEffectivePermissions,
  STUDENT_ROLE,
  TEACHER_ROLE,
  TRAINEE_DASHBOARD_PERMISSION,
  TRAINEE_ROLE,
} from "./rbac.utils";

describe("RBAC dynamic navigation and dashboard access", () => {
  it("navigates ADMIN to /dashboard", () => {
    expect(getHomePathByRole(ADMIN_ROLE, () => true)).toBe("/dashboard");
  });

  it("dynamically navigates student/trainee with trainee permission to /student", () => {
    const hasPermission = (p: string) => p === TRAINEE_DASHBOARD_PERMISSION;

    expect(getHomePathByRole(STUDENT_ROLE, hasPermission)).toBe("/student");
    expect(getHomePathByRole(TRAINEE_ROLE, hasPermission)).toBe("/student");
  });

  it("dynamically navigates teacher/instructor with instructor permission to /teacher", () => {
    const hasPermission = (p: string) => p === INSTRUCTOR_DASHBOARD_PERMISSION;

    expect(getHomePathByRole(INSTRUCTOR_ROLE, hasPermission)).toBe("/teacher");
    expect(getHomePathByRole(TEACHER_ROLE, hasPermission)).toBe("/teacher");
  });

  it("allows custom roles configured by admin to navigate to dashboards", () => {
    expect(
      getHomePathByRole("INTERN", (p: string) => p === TRAINEE_DASHBOARD_PERMISSION),
    ).toBe("/student");

    expect(
      getHomePathByRole("ASSISTANT", (p: string) => p === INSTRUCTOR_DASHBOARD_PERMISSION),
    ).toBe("/teacher");

    expect(getHomePathByRole("AUDITOR", () => false)).toBe("/dashboard");
  });

  it("getHomePathByRole supports fallback without hasPermission", () => {
    expect(getHomePathByRole(TRAINEE_ROLE)).toBe("/student");
    expect(getHomePathByRole(STUDENT_ROLE)).toBe("/student");
    expect(getHomePathByRole(INSTRUCTOR_ROLE)).toBe("/teacher");
    expect(getHomePathByRole(TEACHER_ROLE)).toBe("/teacher");
    expect(getHomePathByRole(ADMIN_ROLE)).toBe("/dashboard");
    expect(getHomePathByRole(null)).toBe("/dashboard");
  });

  it("resolveEffectivePermissions assigns dashboard permissions to trainee and instructor defaults", () => {
    const traineePerms = resolveEffectivePermissions(
      TRAINEE_ROLE,
      {},
      ["MENU_READ", "COURSE_READ"],
    );
    expect(traineePerms).toContain(TRAINEE_DASHBOARD_PERMISSION);

    const instructorPerms = resolveEffectivePermissions(
      INSTRUCTOR_ROLE,
      {},
      ["MENU_READ", INSTRUCTOR_DASHBOARD_PERMISSION, "BOOK_READ"],
    );
    expect(instructorPerms).toContain(INSTRUCTOR_DASHBOARD_PERMISSION);
  });
});
