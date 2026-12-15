export type EntityId = string | number;

export interface BaseDTO {

  id?: EntityId;

  isActive?: boolean;

  createdAt?: string;

  updatedAt?: string;

  createdBy?: EntityId;

  updatedBy?: EntityId;
}

export interface BaseFilter {

  ids?: EntityId[];

  isActive?: boolean;

  createdRange?: [string, string];

  updatedRange?: [string, string];
  
  createdBy?: EntityId;

  updatedBy?: EntityId;
}
