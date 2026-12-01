import { createBaseApiService } from "@/shared/api/base-service.api";
import type { ModuleGroupDTO, ModuleGroupFilter } from "@/features/usermanagement/types";

const path = "/module-groups";

const base = createBaseApiService<ModuleGroupDTO, ModuleGroupFilter>({
    path: path,
});

export const moduleGroupApi = Object.assign({}, base, {});
