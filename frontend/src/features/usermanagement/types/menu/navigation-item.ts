import type { BaseDTO, BaseFilter } from "@/shared/types/common/base";

export interface NavigationItemDTO extends BaseDTO {
    moduleGroupId?: string;
    title?: string;
    url?: string;
    icon?: string;
    description?: string;
    displayOrder?: number;
    requiredPermissionCode?: string;
}

export interface NavigationItemFilter extends BaseFilter {
    moduleGroupId?: string;
    title?: string;
}