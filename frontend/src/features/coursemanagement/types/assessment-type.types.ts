export interface AssessmentTypeDTO {
  id?: number;
  code: string;
  name: string;
  displayOrder: number;
  isActive?: boolean;
  createdAt?: string;
  updatedAt?: string;
  createdBy?: number | string;
  updatedBy?: number | string;
}

export interface AssessmentTypeRequestDTO {
  id?: number;
  code: string;
  name: string;
  displayOrder: number;
  isActive?: boolean;
}

export interface AssessmentTypeFilterDTO {
  code?: string;
  name?: string;
  search?: string;
  isActive?: boolean;
}
