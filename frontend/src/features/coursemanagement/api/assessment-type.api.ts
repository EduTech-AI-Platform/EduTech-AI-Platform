import { createBaseApiService } from "@/shared/api/base-service.api";
import type {
  AssessmentTypeDTO,
  AssessmentTypeFilterDTO,
} from "../types/assessment-type.types";

export const assessmentTypeApi = createBaseApiService<
  AssessmentTypeDTO,
  AssessmentTypeFilterDTO
>({
  path: "/v1/assessment-types",
});
