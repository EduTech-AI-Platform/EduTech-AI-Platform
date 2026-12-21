import { createBaseApiService } from "@/shared/api/base-service.api";
import type { LevelDTO } from "../types/level";

export const levelApi = createBaseApiService<LevelDTO, Partial<LevelDTO>>({
  path: "/user-levels",
});
