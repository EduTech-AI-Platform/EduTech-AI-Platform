import type { BaseDTO, BaseFilter } from "@/shared/types/common/base";

export interface SkillDTO extends BaseDTO {
    code?: string;
    categoryId?: string | number;
    categoryName?: string;
    name?: string;
    isActive?: boolean;
}

export interface SkillFilter extends BaseFilter {
    code?: string;
    category?: string;
    name?: string;
    isActive?: boolean;
}