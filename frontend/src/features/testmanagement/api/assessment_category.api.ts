import { createBaseApiService } from "@/shared/api/base-service.api";
import type { AssessmentCategoryDTO, AssessmentCategoryFilter } from "@/features/testmanagement/types";

const path = "/v1/assessment-categories";

const base = createBaseApiService<AssessmentCategoryDTO, AssessmentCategoryFilter>({
    path: path
});

export const assessmentCategoryApi = Object.assign({}, base, {});