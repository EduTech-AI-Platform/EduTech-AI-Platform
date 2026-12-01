export interface AcademyBrandDTO {
  id: number;
  code: string;
  name: string;
  isActive?: boolean;
  createdAt?: string;
  updatedAt?: string;
  createdBy?: number;
  updatedBy?: number;
}

export interface AcademyBrandRequestDTO {
  code: string;
  name: string;
  isActive?: boolean;
}

export interface AcademyBrandFilterDTO {
  code?: string;
  name?: string;
  isActive?: boolean;
}
