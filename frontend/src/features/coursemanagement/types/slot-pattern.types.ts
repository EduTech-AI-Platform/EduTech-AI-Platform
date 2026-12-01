export type DayOfWeek =
  | "MONDAY"
  | "TUESDAY"
  | "WEDNESDAY"
  | "THURSDAY"
  | "FRIDAY"
  | "SATURDAY"
  | "SUNDAY";

export const WEEKDAYS: readonly DayOfWeek[] = [
  "MONDAY",
  "TUESDAY",
  "WEDNESDAY",
  "THURSDAY",
  "FRIDAY",
  "SATURDAY",
  "SUNDAY",
] as const;

export const WEEKDAY_LABELS: Record<DayOfWeek, string> = {
  MONDAY: "Monday",
  TUESDAY: "Tuesday",
  WEDNESDAY: "Wednesday",
  THURSDAY: "Thursday",
  FRIDAY: "Friday",
  SATURDAY: "Saturday",
  SUNDAY: "Sunday",
};

export const WEEKDAY_SHORT_LABELS: Record<DayOfWeek, string> = {
  MONDAY: "Mon",
  TUESDAY: "Tue",
  WEDNESDAY: "Wed",
  THURSDAY: "Thu",
  FRIDAY: "Fri",
  SATURDAY: "Sat",
  SUNDAY: "Sun",
};

export interface SlotSectionSummaryDTO {
  id: number;
  slotPatternId?: number;
  dayOfWeek: DayOfWeek;
  sectionNo: number;
  startTime: string; // "HH:mm:ss" or "HH:mm"
  endTime: string;   // "HH:mm:ss" or "HH:mm"
  durationMinutes?: number;
  isActive?: boolean;
}

export interface SlotSectionDetailDTO {
  id: number;
  slotPatternId?: number;
  slotPatternCode?: string;
  slotPatternName?: string;
  dayOfWeek: DayOfWeek;
  sectionNo: number;
  startTime: string; // "HH:mm:ss" or "HH:mm"
  endTime: string;   // "HH:mm:ss" or "HH:mm"
  durationMinutes?: number;
  isActive?: boolean;
  createdAt?: string;
  updatedAt?: string;
}

export interface SlotSectionRequestDTO {
  slotPatternId: number;
  dayOfWeek: DayOfWeek;
  sectionNo: number;
  startTime: string;
  endTime: string;
  isActive?: boolean;
}

export interface SlotPatternSummaryDTO {
  id: number;
  code: string;
  name: string;
  academyBrandId?: number | null;
  academyBrandCode?: string | null;
  academyBrandName?: string | null;
  departmentId?: number | null;
  departmentCode?: string | null;
  departmentName?: string | null;
  displayOption?: string;
  isActive?: boolean;
}

export interface SlotPatternDetailDTO {
  id: number;
  code: string;
  name: string;
  academyBrandId?: number | null;
  academyBrandCode?: string | null;
  academyBrandName?: string | null;
  departmentId?: number | null;
  departmentCode?: string | null;
  departmentName?: string | null;
  displayOption?: string;
  slotSections: SlotSectionDetailDTO[];
  isActive?: boolean;
  createdAt?: string;
  updatedAt?: string;
  createdBy?: number;
  updatedBy?: number;
}

export interface SlotPatternRequestDTO {
  code: string;
  name: string;
  academyBrandId?: number | null;
  departmentId?: number | null;
  isActive?: boolean;
}

export interface SlotPatternFilterDTO {
  search?: string;
  academyBrandId?: number;
  departmentId?: number;
  isActive?: boolean;
}

export interface DaySectionItem {
  id?: number;
  sectionNo: number;
  startTime: string; // "08:00"
  endTime: string;   // "12:00"
}

export interface DayScheduleState {
  dayOfWeek: DayOfWeek;
  active: boolean;
  sections: DaySectionItem[];
}

export type WeeklyScheduleState = Record<DayOfWeek, DayScheduleState>;

export interface SlotPatternFormValues {
  id?: number;
  code: string;
  name: string;
  academyBrandId: number | null;
  departmentId: number | null;
  isActive: boolean;
  schedule: WeeklyScheduleState;
}
