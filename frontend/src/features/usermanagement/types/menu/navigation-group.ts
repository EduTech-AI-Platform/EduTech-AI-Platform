import type { BaseDTO, BaseFilter } from "@/shared/types/common/base";

export interface NavigationGroupDTO extends BaseDTO {
    name?: string;
    description?: string;
    displayOrder?: number;
}

export type NavigationGroupFilter = BaseFilter;
