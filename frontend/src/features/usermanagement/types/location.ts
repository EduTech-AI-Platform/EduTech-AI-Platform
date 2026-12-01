import type { BaseDTO, BaseFilter } from "@/shared/types/common/base";

export interface LocationDTO extends BaseDTO {
  locationCode?: string;
  locationName?: string;
  address?: string;
  isActive?: boolean;
}

export type LocationFilter = Partial<BaseFilter> & {
  locationCode?: string;
  locationName?: string;
  address?: string;
};
