import axiosInstance from "@/shared/api/axios";
import { createBaseApiService } from "@/shared/api/base-service.api";
import type { PageResponse } from "@/shared/types/common/pageable";
import type { Pagination } from "@/shared/types";
import type {
  HolidayDetailDTO,
  HolidayFilterDTO,
  HolidayRequestDTO,
  HolidaySummaryDTO,
} from "../types/holiday.types";

/**
 * Format date string from "YYYY-MM-DD" to "DD/MM/YYYY"
 */
export const formatHolidayDate = (dateStr?: string): string => {
  if (!dateStr) return "-";
  const parts = dateStr.split("-");
  if (parts.length === 3) {
    const [year, month, day] = parts;
    return `${day}/${month}/${year}`;
  }
  return dateStr;
};

/**
 * Returns the localized English day of week (e.g. "Monday", "Tuesday")
 */
export const getHolidayDayOfWeek = (dateStr?: string): string => {
  if (!dateStr) return "-";
  try {
    const [year, month, day] = dateStr.split("-").map(Number);
    if (!year || !month || !day) return "-";
    const date = new Date(year, month - 1, day);
    return date.toLocaleDateString("en-US", { weekday: "long" });
  } catch {
    return "-";
  }
};

const baseHolidayService = createBaseApiService<
  HolidaySummaryDTO,
  HolidayFilterDTO
>({
  path: "/v1/holidays",
});

export const holidayQueryKeys = {
  all: ["holidays"] as const,
  list: (pagination: Pagination, search?: string, filter?: HolidayFilterDTO) =>
    ["holidays", "list", pagination, search, filter] as const,
  detail: (id: number | string) => ["holidays", "detail", id] as const,
};

export const holidayApi = {
  ...baseHolidayService,

  getPage: async (
    pagination: Pagination,
    search?: string,
    filter?: HolidayFilterDTO
  ): Promise<PageResponse<HolidaySummaryDTO>> => {
    return baseHolidayService.getPage(pagination, search, filter);
  },

  getById: async (id: number | string): Promise<HolidayDetailDTO> => {
    const { data } = await axiosInstance.get<HolidayDetailDTO>(`/v1/holidays/${id}`);
    return data;
  },

  create: async (payload: HolidayRequestDTO): Promise<HolidayDetailDTO> => {
    const { data } = await axiosInstance.post<HolidayDetailDTO>("/v1/holidays", payload);
    return data;
  },

  update: async (
    id: number | string,
    payload: HolidayRequestDTO
  ): Promise<HolidayDetailDTO> => {
    const { data } = await axiosInstance.put<HolidayDetailDTO>(`/v1/holidays/${id}`, payload);
    return data;
  },

  delete: async (id: number | string): Promise<void> => {
    await axiosInstance.delete(`/v1/holidays/${id}`);
  },
};
