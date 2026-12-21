import type { BaseDTO, BaseFilter } from "@/shared/types/common/base";

export interface RoleDTO extends BaseDTO {
  name?: string;
  description?: string;
  permissionIds?: number[];
}

export interface RoleFilter extends BaseFilter {
  permissionIds?: number[];
}
