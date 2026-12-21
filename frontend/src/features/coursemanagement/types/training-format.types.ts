export interface TrainingFormatDTO {
  id?: number;
  code: string;
  name: string;
  displayOrder: number;
  isActive?: boolean;
  createdAt?: string;
  updatedAt?: string;
  createdBy?: number;
  updatedBy?: number;
}

export interface TrainingFormatRequestDTO {
  id?: number;
  code: string;
  name: string;
  displayOrder: number;
  isActive?: boolean;
}

export interface TrainingFormatFilterDTO {
  code?: string;
  search?: string;
  isActive?: boolean;
}
