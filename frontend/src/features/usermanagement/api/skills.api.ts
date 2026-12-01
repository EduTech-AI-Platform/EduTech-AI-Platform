import { createBaseApiService } from "@/shared/api/base-service.api";
import type { SkillDTO, SkillFilter } from "../types/skill.ts";

const path = "/skills";

const base = createBaseApiService<SkillDTO, SkillFilter>({
    path: path,
});

export const skillApi = Object.assign({}, base, {});