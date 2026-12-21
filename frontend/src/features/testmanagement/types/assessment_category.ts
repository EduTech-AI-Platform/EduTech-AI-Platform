import type { BaseDTO, BaseFilter } from "@/shared/types";


export interface AssessmentCategoryDTO extends BaseDTO {
    code?: string;
    name?: string;
    description?: string;
}

export type AssessmentCategoryFilter = BaseFilter;