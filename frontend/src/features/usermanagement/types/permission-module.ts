import type { BaseDTO, BaseFilter } from "@/shared/types/common/base";

export interface PermissionModuleDTO extends BaseDTO {
  code?: string;
  name?: string;
  description?: string;
  displayOrder?: number;
  permissionCount?: number;
}

export interface PermissionModuleFilter extends BaseFilter {
  code?: string;
  name?: string;
}
