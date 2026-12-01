export interface DeliveryTypeSummaryDTO {
  id: number;
  code: string;
  name: string;
  description?: string | null;
  isActive: boolean;
}

export interface DeliveryTypeDetailDTO extends DeliveryTypeSummaryDTO {
  createdAt?: string | null;
  updatedAt?: string | null;
  createdBy?: number | null;
  updatedBy?: number | null;
}

export interface DeliveryTypeRequestDTO {
  code: string;
  name: string;
  description?: string | null;
  isActive: boolean;
}

export interface DeliveryTypeFilterDTO {
  code?: string;
  isActive?: boolean;
}
