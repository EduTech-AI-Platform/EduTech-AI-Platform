import type { InstructorDTO, InstructorFilter } from "@/features/usermanagement/types";
import { createBaseApiService } from "@/shared/api/base-service.api";

const path = "/instructors";

const base = createBaseApiService<InstructorDTO, InstructorFilter>({ path: path });

export const instructorApi = {
  ...base,
  create: (data: Partial<InstructorDTO>) => base.create({ isActive: true, ...data } as InstructorDTO),
};
