import { createBaseApiService } from "@/shared/api/base-service.api";
import type { LocationDTO, LocationFilter } from "@/features/usermanagement/types";

export const locationApi = createBaseApiService<LocationDTO, LocationFilter>({
  path: "/locations",
});
