import { createBaseApiService } from "@/shared/api/base-service.api";
import type { NavigationItemDTO, NavigationItemFilter } from "@/features/usermanagement/types";

const path = "/modules";

const base = createBaseApiService<NavigationItemDTO, NavigationItemFilter>({
    path: path,
});

export const navigationItemApi = Object.assign({}, base, {});
