import { createBaseApiService } from "@/shared/api/base-service.api";
import type { StudentScoreDTO, StudentScoreFilter } from "@/features/testmanagement/types";

const path = "/student-scores";

const base = createBaseApiService<StudentScoreDTO, StudentScoreFilter>({
  path,
});

export const studentScoreApi = Object.assign({}, base, {});
