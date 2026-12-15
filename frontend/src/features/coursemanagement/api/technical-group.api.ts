import { createBaseApiService } from "@/shared/api/base-service.api";
import axiosInstance from "@/shared/api/axios";
import type { PageResponse } from "@/shared/types/common/pageable";
import type {
  TechnicalGroupDetailDTO,
  TechnicalGroupFilterDTO,
  TechnicalGroupRequestDTO,
  TechnicalGroupSummaryDTO,
} from "../types/technical-group.types";
import mockTechnicalGroups from "../data/technical-group.json";

const baseTechnicalGroupService = createBaseApiService<TechnicalGroupDetailDTO, TechnicalGroupFilterDTO>({
  path: "/v1/technical-groups",
});

export const technicalGroupApi = {
  ...baseTechnicalGroupService,

  /**
   * Enhanced getPage that fetches from BE with fallback to mock data if BE returns empty or error
   */
  getPageWithFallback: async (
    pagination: { page?: number; size?: number; sort?: string },
    search?: string,
    filter?: TechnicalGroupFilterDTO,
  ): Promise<PageResponse<TechnicalGroupSummaryDTO>> => {
    try {
      const result = await baseTechnicalGroupService.getPage(pagination, search, filter);
      if (result && Array.isArray(result.content) && result.content.length > 0) {
        return result as PageResponse<TechnicalGroupSummaryDTO>;
      }
    } catch (err) {
      console.warn("Technical Group API error or empty, using mock data fallback:", err);
    }

    let items = [...(mockTechnicalGroups as unknown as TechnicalGroupSummaryDTO[])];
    if (search && search.trim()) {
      const q = search.toLowerCase().trim();
      items = items.filter(
        (tg) => tg.code.toLowerCase().includes(q) || tg.name.toLowerCase().includes(q),
      );
    }

    if (filter?.isActive !== undefined) {
      items = items.filter((tg) => tg.isActive === filter.isActive);
    }

    const page = pagination.page ?? 0;
    const size = pagination.size ?? 20;
    const totalElements = items.length;
    const start = page * size;
    const pageItems = items.slice(start, start + size);

    return {
      content: pageItems,
      items: pageItems,
      page,
      size,
      totalElements,
      totalPages: Math.ceil(totalElements / size) || 1,
      hasNext: page < Math.ceil(totalElements / size) - 1,
      hasPrevious: page > 0,
    };
  },

  /**
   * Enhanced getById with mock fallback
   */
  getByIdWithFallback: async (id: number | string): Promise<TechnicalGroupDetailDTO> => {
    try {
      const result = await baseTechnicalGroupService.getById(String(id));
      if (result && result.code) {
        return result as TechnicalGroupDetailDTO;
      }
    } catch (err) {
      console.warn("Technical Group getById error, using mock fallback:", err);
    }

    const found = (mockTechnicalGroups as unknown as TechnicalGroupDetailDTO[]).find(
      (tg) => String(tg.id) === String(id),
    );
    if (found) return found;

    return (mockTechnicalGroups as unknown as TechnicalGroupDetailDTO[])[0];
  },

  /**
   * Create technical group
   */
  createTechnicalGroup: async (payload: TechnicalGroupRequestDTO): Promise<TechnicalGroupDetailDTO> => {
    const response = await axiosInstance.post<TechnicalGroupDetailDTO>("/v1/technical-groups", payload);
    return response.data;
  },

  /**
   * Update technical group
   */
  updateTechnicalGroup: async (
    id: number | string,
    payload: TechnicalGroupRequestDTO,
  ): Promise<TechnicalGroupDetailDTO> => {
    const response = await axiosInstance.put<TechnicalGroupDetailDTO>(`/v1/technical-groups/${id}`, payload);
    return response.data;
  },
};
