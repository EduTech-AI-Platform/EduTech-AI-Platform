import { createBaseApiService } from "@/shared/api/base-service.api";
import type { RoleDTO, RoleFilter } from "@/features/usermanagement/types";

const path = "/roles";

export const roleApi = createBaseApiService<RoleDTO, RoleFilter>({
  path: path,
});
