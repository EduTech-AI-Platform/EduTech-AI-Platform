import { createBaseApiService } from "@/shared/api/base-service.api";
import type { NavigationGroupDTO, NavigationGroupFilter } from "@/features/usermanagement/types";

const path = "/module-groups";

const base = createBaseApiService<NavigationGroupDTO, NavigationGroupFilter>({
    path: path,
});

export const navigationGroupApi = Object.assign({}, base, {});
