import type { BaseDTO, BaseFilter } from "@/shared/types";

export interface LevelDTO extends BaseDTO {
  code?: string;
  name?: string;
  type?: string;
  description?: string;
}

export type LevelFilter = BaseFilter & Pick<LevelDTO, "code" | "name" | "type">;
