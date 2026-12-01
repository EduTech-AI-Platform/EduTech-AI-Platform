import type { BaseDTO, BaseFilter } from "@/shared/types/common/base";

export interface SkillCategoryDTO extends BaseDTO {
    name?: string;
    description?: string;
    isActive?: boolean;
}

export interface SkillCategoryFilter extends BaseFilter {
    name?: string;
    isActive?: boolean;
}