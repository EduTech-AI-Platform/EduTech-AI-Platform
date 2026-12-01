import { createBaseApiService } from "@/shared/api/base-service.api";
import type { SkillCategoryDTO, SkillCategoryFilter } from "../types/skill-category.ts";

const path = "/skill-categories";

const base = createBaseApiService<SkillCategoryDTO, SkillCategoryFilter>({
    path: path,
});

export const skillCategoryApi = Object.assign({}, base, {});