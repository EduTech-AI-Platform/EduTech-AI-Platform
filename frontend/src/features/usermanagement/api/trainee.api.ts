import type { TraineeDTO, TraineeFilter } from "@/features/usermanagement/types";
import { createBaseApiService } from "@/shared/api/base-service.api";

const path = "/trainees";

const base = createBaseApiService<TraineeDTO, TraineeFilter>({ path: path });

export const traineeApi = {
  ...base,
  create: (data: Partial<TraineeDTO>) => base.create({ isActive: true, ...data } as TraineeDTO),
};
