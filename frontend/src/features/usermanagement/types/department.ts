import type { BaseDTO, BaseFilter } from "@/shared/types/common/base";

export interface DepartmentDTO extends BaseDTO {
  code?: string;
  name?: string;
  description?: string;
  locationId?: number | null;
  locationName?: string | null;
  parentDepartmentId?: number | null;
  parentDepartmentName?: string | null;
  /** Users linked directly to this department (same list as Department Members). */
  userCount?: number;
  /** Distinct users in this department and all of its sub-departments. */
  totalUserCount?: number;
  isActive?: boolean;
}

export interface DepartmentTreeDTO {
  id: number;
  code: string;
  name: string;
  parentId?: number | null;
  children: DepartmentTreeDTO[];
}

export type DepartmentFilter = Partial<BaseFilter> & {
  code?: string;
  name?: string;
  description?: string;
  locationId?: number;
  parentDepartmentId?: number;
};
