import { createBaseApiService } from "@/shared/api/base-service.api";
import type { AcademyBrandDTO, AcademyBrandFilterDTO } from "../types/academy-brand.types";

export const academyBrandApi = createBaseApiService<AcademyBrandDTO, AcademyBrandFilterDTO>({
  path: "/v1/academy-brand",
});
