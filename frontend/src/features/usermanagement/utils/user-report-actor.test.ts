import { describe, expect, it } from "vitest";
import { getUserReportActorKey } from "./user-report-actor";

describe("getUserReportActorKey", () => {
  it("ignores presentation and collection ordering while preserving permission scope changes", () => {
    const first = getUserReportActorKey("REPORTER@example.test", {
      roleCodes: ["ADMIN"], permissionCodes: ["USER_READ", "USER_REPORT_READ"], globalPermissionCodes: ["USER_READ"],
      roleAssignments: [{ roleCode: "ADMIN", scopeType: "DEPARTMENT", departmentId: 4 }], menuGroups: [{ code: "one", label: "One", modules: [] }],
      permissionScopes: { USER_READ: { global: false, departmentIds: [4, 2] } }, globalOnlyPermissionCodes: [], adminWorkspace: "DEPARTMENT",
    });
    const same = getUserReportActorKey("reporter@example.test", {
      roleCodes: ["ADMIN"], permissionCodes: ["USER_REPORT_READ", "USER_READ"], globalPermissionCodes: ["USER_READ"],
      roleAssignments: [{ roleCode: "ADMIN", scopeType: "DEPARTMENT", departmentId: 4 }], menuGroups: [{ code: "two", label: "Two", modules: [] }],
      permissionScopes: { USER_READ: { global: false, departmentIds: [2, 4] } }, globalOnlyPermissionCodes: [], adminWorkspace: "DEPARTMENT",
    });
    const changedScope = getUserReportActorKey("reporter@example.test", {
      roleCodes: ["ADMIN"], permissionCodes: ["USER_REPORT_READ", "USER_READ"], globalPermissionCodes: ["USER_READ"],
      roleAssignments: [{ roleCode: "ADMIN", scopeType: "DEPARTMENT", departmentId: 4 }], menuGroups: [],
      permissionScopes: { USER_READ: { global: false, departmentIds: [2] } }, globalOnlyPermissionCodes: [], adminWorkspace: "DEPARTMENT",
    });

    expect(same).toBe(first);
    expect(changedScope).not.toBe(first);
  });
});
