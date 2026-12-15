import { createBaseApiService } from "@/shared/api/base-service.api";
import type { AssessmentCategoryDTO, AssessmentCategoryFilter } from "@/features/testmanagement/types";

const path = "/v1/assessment-categories";

const base = createBaseApiService<AssessmentCategoryDTO, AssessmentCategoryFilter>({
    path: path
});

export const assessmentCategoryApi = Object.assign({}, base, {
    getAll: async (): Promise<AssessmentCategoryDTO[]> => {
        const firstPage = await base.getPage({ page: 0, size: 100 });
        if (firstPage.totalPages <= 1) return firstPage.content;

        const remainingPages = await Promise.all(
            Array.from({ length: firstPage.totalPages - 1 }, (_, index) =>
                base.getPage({ page: index + 1, size: 100 }),
            ),
        );
        return [firstPage, ...remainingPages].flatMap((page) => page.content);
    },
});
