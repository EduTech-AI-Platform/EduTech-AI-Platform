export interface StaffRoleSummaryDTO {
  id: number;
  code: string;
  name: string;
  description?: string | null;
  isActive: boolean;
}

export interface StaffRoleDetailDTO extends StaffRoleSummaryDTO {
  createdAt?: string | null;
  updatedAt?: string | null;
  createdBy?: number | null;
  updatedBy?: number | null;
}

export interface StaffRoleRequestDTO {
  code: string;
  name: string;
  description?: string | null;
  isActive: boolean;
}

export interface StaffRoleFilterDTO {
  code?: string;
  isActive?: boolean;
}
