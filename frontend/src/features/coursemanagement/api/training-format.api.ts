import { createBaseApiService } from "@/shared/api/base-service.api";
import type {
  TrainingFormatDTO,
  TrainingFormatFilterDTO,
} from "../types/training-format.types";

export const trainingFormatApi = createBaseApiService<
  TrainingFormatDTO,
  TrainingFormatFilterDTO
>({
  path: "/v1/training-formats",
});
