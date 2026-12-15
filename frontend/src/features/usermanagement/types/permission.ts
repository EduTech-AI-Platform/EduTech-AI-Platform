import type { BaseDTO, BaseFilter } from "@/shared/types/common/base";

export interface PermissionDTO extends BaseDTO {
  name?: string;
  code?: string;
  description?: string;
  resource?: string;
  moduleCode?: string;
  action?: string;
}

export interface PermissionFilter extends BaseFilter {
  resource?: string;
  moduleCode?: string;
  action?: string;
}
