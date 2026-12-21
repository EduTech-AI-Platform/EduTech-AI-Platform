import { describe, expect, it } from "vitest";
import { buildPermissionCatalogOptions } from "./permission-catalog.utils";

describe("permission catalog options", () => {
  it("builds options from the module catalog only", () => {
    const options = buildPermissionCatalogOptions({
      modules: [
        { code: "USER_MANAGEMENT", name: "User Management", isActive: true },
        { code: "COURSE_MANAGEMENT", name: "Course Management", isActive: true },
      ],
    });

    expect(options.modules).toEqual([
      { label: "User Management (USER_MANAGEMENT)", value: "USER_MANAGEMENT", disabled: false },
      { label: "Course Management (COURSE_MANAGEMENT)", value: "COURSE_MANAGEMENT", disabled: false },
    ]);
    expect(options).not.toHaveProperty("functions");
  });
});
