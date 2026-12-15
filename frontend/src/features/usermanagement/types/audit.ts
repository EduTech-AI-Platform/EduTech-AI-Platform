import type { BaseDTO, BaseFilter } from "@/shared/types/common/base";

export interface AuditDTO extends BaseDTO {
  id?: number;
  module?: string;
  actor?: string;
  action?: string;
  object?: string;
  result?: string;
  beforeState?: string;
  afterState?: string;
  description?: string;
  ipAddress?: string;
}

export type AuditFilter = Partial<BaseFilter> & {
  module?: string;
  modules?: string[];
  actor?: string;
  actors?: string[];
  userId?: string | number;
  action?: string;
  object?: string;
  result?: string;
  beforeState?: string;
  afterState?: string;
  ipAddress?: string;
  fromTime?: string;
  toTime?: string;
  date?: string;
  hour?: number;
  startHour?: number;
  endHour?: number;
};
