export interface HolidaySummaryDTO {
  id: number;
  date: string; // "YYYY-MM-DD"
  name: string;
  academyBrandId?: number | null;
  academyBrandCode?: string | null;
  academyBrandName?: string | null;
  isActive: boolean;
}

export interface HolidayDetailDTO {
  id: number;
  date: string; // "YYYY-MM-DD"
  name: string;
  academyBrandId?: number | null;
  academyBrandCode?: string | null;
  academyBrandName?: string | null;
  isActive: boolean;
  createdAt?: string;
  updatedAt?: string;
  createdBy?: number;
  updatedBy?: number;
}

export interface HolidayRequestDTO {
  date: string; // "YYYY-MM-DD"
  name: string;
  academyBrandId?: number | null;
  isActive: boolean;
}

export interface HolidayFilterDTO {
  search?: string;
  academyBrandId?: number;
  year?: number | string;
  isActive?: boolean;
}

export interface HolidayFormValues {
  id?: number;
  name: string;
  date: string;
  academyBrandId: number | null;
  isActive: boolean;
  description?: string;
}
