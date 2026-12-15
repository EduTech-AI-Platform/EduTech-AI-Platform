import dayjs from "dayjs";
import axiosInstance from "@/shared/api/axios";
import { createBaseApiService } from "@/shared/api/base-service.api";
import type { FileFormat } from "@/shared/types/common/file-format";
import type { PageResponse, Pagination } from "@/shared/types/common/pageable";
import type { ClassActivityDTO, ClassActivityFilterDTO, ClassActivityRequestDTO, ClassActivityType } from "../types/class-activity.types";

const base = createBaseApiService<ClassActivityDTO, ClassActivityFilterDTO>({ path: "/v1/class-activities" });
export const classActivityQueryKeys = {
  all: ["class_activity"] as const,
  detail: (id: number) => ["class_activity", "detail", id] as const,
  forClass: (id: number) => ["class_activity", "class", id] as const,
  classPage: (id: number, selection: string, page: number, size: number) => ["class_activity", "class", id, { selection, page, size }] as const,
};
function serverFilter(filter: ClassActivityFilterDTO) {
  const { createdAt, ...rest } = filter;
  return { ...rest,
    createdFrom: createdAt?.from ? `${createdAt.from}T00:00:00` : rest.createdFrom,
    createdBefore: createdAt?.to ? dayjs(createdAt.to).add(1, "day").format("YYYY-MM-DD[T]00:00:00") : rest.createdBefore,
  };
}
export const classActivityApi = {
  ...base,
  getPage: (pagination: Pagination, search?: string, filter: ClassActivityFilterDTO = {}) => base.getPage(pagination, search, serverFilter(filter)),
  getForClass: async (classId: number, types: ClassActivityType[], page: number, size: number, signal?: AbortSignal): Promise<PageResponse<ClassActivityDTO>> => {
    const { data } = await axiosInstance.get<PageResponse<ClassActivityDTO>>(`/v1/training-classes/${classId}/activities`, { params: { types: types.join(","), page, size }, signal });
    return data;
  },
  create: async (payload: ClassActivityRequestDTO): Promise<ClassActivityDTO> => (await axiosInstance.post<ClassActivityDTO>("/v1/class-activities", payload)).data,
  update: async (id: string | number, payload: ClassActivityRequestDTO): Promise<ClassActivityDTO> => (await axiosInstance.put<ClassActivityDTO>(`/v1/class-activities/${id}`, payload)).data,
  createForClass: async (classId: number, payload: ClassActivityRequestDTO): Promise<ClassActivityDTO> => (await axiosInstance.post<ClassActivityDTO>(`/v1/training-classes/${classId}/activities`, payload)).data,
  updateForClass: async (classId: number, id: number, payload: ClassActivityRequestDTO): Promise<ClassActivityDTO> => (await axiosInstance.put<ClassActivityDTO>(`/v1/training-classes/${classId}/activities/${id}`, payload)).data,
  deleteForClass: async (classId: number, id: number): Promise<void> => { await axiosInstance.delete(`/v1/training-classes/${classId}/activities/${id}`); },
  export: async (format: FileFormat, filter: ClassActivityFilterDTO = {}, search?: string): Promise<Blob> => {
    const params = new URLSearchParams({ format });
    if (search) params.set("search", search);
    Object.entries(serverFilter(filter)).forEach(([key, value]) => {
      if (value == null) return;
      if (Array.isArray(value)) value.forEach((entry) => params.append(key, String(entry)));
      else params.set(key, String(value));
    });
    return (await axiosInstance.get<Blob>("/v1/class-activities/export", { params, responseType: "blob" })).data;
  },
};
