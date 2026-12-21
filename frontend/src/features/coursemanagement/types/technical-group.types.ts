export interface TechnicalGroupDTO {
  id: number;
  code: string;
  name: string;
  isActive?: boolean;
  createdAt?: string;
  updatedAt?: string;
  createdBy?: number | string;
  updatedBy?: number | string;
}

export type TechnicalGroupSummaryDTO = TechnicalGroupDTO;
export type TechnicalGroupDetailDTO = TechnicalGroupDTO;

export interface TechnicalGroupRequestDTO {
  id?: number;
  code: string;
  name: string;
  isActive?: boolean;
}

export interface TechnicalGroupFilterDTO {
  search?: string;
  code?: string;
  name?: string;
  isActive?: boolean;
}
