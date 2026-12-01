export interface RoleAssignmentDTO {
  roleId: number;
  roleName: string;
  scopeType: "GLOBAL" | "DEPARTMENT";
  departmentId?: number | null;
  departmentName?: string | null;
}

export interface RoleAssignmentOptionDTO {
  id: number;
  name: string;
  description?: string;
}

export interface RoleAssignmentRequest {
  roleId: number;
  scopeType: "GLOBAL" | "DEPARTMENT";
  departmentId?: number | null;
}
