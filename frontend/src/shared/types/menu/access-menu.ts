import type { BaseDTO } from "../common/base";

export interface AccessMenuDTO {
  id: number;
  title: string;
  url: string;
  icon?: string;
  requiredPermissionCode?: string;
  displayOrder?: number;
}

export interface AccessMenuGroupDTO extends BaseDTO {
  name: string;
  description?: string;
  displayOrder?: number;
  modules: AccessMenuDTO[];
}
