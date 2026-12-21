export interface TraineeTypeSummaryDTO {
  id: number;
  code: string;
  name: string;
  isActive: boolean;
}

export interface TraineeTypeDetailDTO extends TraineeTypeSummaryDTO {
  createdAt?: string | null;
  updatedAt?: string | null;
  createdBy?: number | null;
  updatedBy?: number | null;
}

export interface TraineeTypeRequestDTO {
  code: string;
  name: string;
  isActive: boolean;
}

export interface TraineeTypeFilterDTO {
  code?: string;
  isActive?: boolean;
}
