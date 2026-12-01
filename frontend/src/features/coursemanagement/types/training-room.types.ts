export interface TrainingRoomDTO {
  id: number;
  code: string;
  name: string;
  capacity?: number;
  building?: string;
  isActive: boolean;
  displayOrder?: number;
  description?: string;
}

export interface TrainingRoomOption {
  id: number;
  code: string;
  name: string;
  building?: string;
  capacity?: number;
}

