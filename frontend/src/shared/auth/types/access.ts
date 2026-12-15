import type { AccessMenuGroupDTO } from "@/shared/types/menu/access-menu";

export interface RoleScopeDTO {
  roleCode: string;
  scopeType: "GLOBAL" | "DEPARTMENT";
  departmentId?: number | null;
  departmentName?: string | null;
}

export interface CurrentAccessDTO {
  roleCodes: string[];
  permissionCodes: string[];
  globalPermissionCodes: string[];
  roleAssignments: RoleScopeDTO[];
  menuGroups: AccessMenuGroupDTO[];
  permissionScopes?: Record<string, { global: boolean; departmentIds: number[] }>;
  globalOnlyPermissionCodes?: string[];
  adminWorkspace?: "SYSTEM" | "DEPARTMENT" | null;
}
