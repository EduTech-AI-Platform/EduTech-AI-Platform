import axiosInstance from "@/shared/api/axios";
import { createBaseApiService } from "@/shared/api/base-service.api";
import type { PageResponse } from "@/shared/types/common/pageable";
import type { Pagination } from "@/shared/types";
import type {
  DayOfWeek,
  SlotPatternDetailDTO,
  SlotPatternFilterDTO,
  SlotPatternFormValues,
  SlotPatternRequestDTO,
  SlotPatternSummaryDTO,
  SlotSectionDetailDTO,
  SlotSectionRequestDTO,
  SlotSectionSummaryDTO,
} from "../types/slot-pattern.types";

export const formatTimeForApi = (time: string): string => {
  if (!time) return "00:00:00";
  const trimmed = time.trim();
  if (trimmed.length === 5) return `${trimmed}:00`;
  return trimmed;
};

export const formatTimeForUi = (time?: string): string => {
  if (!time) return "";
  const trimmed = time.trim();
  if (trimmed.length >= 5) return trimmed.substring(0, 5);
  return trimmed;
};

const baseSlotPatternService = createBaseApiService<
  SlotPatternSummaryDTO,
  SlotPatternFilterDTO
>({
  path: "/v1/slot-patterns",
});

const baseSlotSectionService = createBaseApiService<
  SlotSectionSummaryDTO,
  Record<string, any>
>({
  path: "/v1/slot-sections",
});

export const slotPatternQueryKeys = {
  all: ["slot-patterns"] as const,
  list: (pagination: Pagination, search?: string, filter?: SlotPatternFilterDTO) =>
    ["slot-patterns", "list", pagination, search, filter] as const,
  detail: (id: number | string) => ["slot-patterns", "detail", id] as const,
  allWithSections: (pagination: Pagination, search?: string) =>
    ["slot-patterns", "allWithSections", pagination, search] as const,
};

export const slotSectionApi = {
  ...baseSlotSectionService,

  create: async (payload: SlotSectionRequestDTO): Promise<SlotSectionDetailDTO> => {
    const { data } = await axiosInstance.post<SlotSectionDetailDTO>(
      "/v1/slot-sections",
      payload
    );
    return data;
  },

  update: async (
    id: number | string,
    payload: SlotSectionRequestDTO
  ): Promise<SlotSectionDetailDTO> => {
    const { data } = await axiosInstance.put<SlotSectionDetailDTO>(
      `/v1/slot-sections/${id}`,
      payload
    );
    return data;
  },

  delete: async (id: number | string): Promise<void> => {
    await axiosInstance.delete(`/v1/slot-sections/${id}`);
  },

  getByPatternId: async (patternId: number | string): Promise<SlotSectionSummaryDTO[]> => {
    const { data } = await axiosInstance.get<PageResponse<SlotSectionSummaryDTO>>(
      "/v1/slot-sections",
      {
        params: {
          slotPatternId: patternId,
          size: 100,
        },
      }
    );
    return data.content || [];
  },
};

export const slotPatternApi = {
  ...baseSlotPatternService,

  getById: async (id: number | string): Promise<SlotPatternDetailDTO> => {
    const { data } = await axiosInstance.get<SlotPatternDetailDTO>(
      `/v1/slot-patterns/${id}`
    );
    return data;
  },

  create: async (payload: SlotPatternRequestDTO): Promise<SlotPatternDetailDTO> => {
    const { data } = await axiosInstance.post<SlotPatternDetailDTO>(
      "/v1/slot-patterns",
      payload
    );
    return data;
  },

  update: async (
    id: number | string,
    payload: SlotPatternRequestDTO
  ): Promise<SlotPatternDetailDTO> => {
    const { data } = await axiosInstance.put<SlotPatternDetailDTO>(
      `/v1/slot-patterns/${id}`,
      payload
    );
    return data;
  },

  delete: async (id: number | string): Promise<void> => {
    await axiosInstance.delete(`/v1/slot-patterns/${id}`);
  },

  /**
   * Fetches a page of slot patterns along with their detail sections.
   * Ensures the weekly matrix table displays the exact time sections for each pattern.
   */
  getPageWithSections: async (
    pagination: Pagination,
    search?: string,
    filter?: SlotPatternFilterDTO
  ): Promise<PageResponse<SlotPatternDetailDTO>> => {
    const summaryPage = await baseSlotPatternService.getPage(pagination, search, filter);
    if (!summaryPage.content || summaryPage.content.length === 0) {
      return {
        ...summaryPage,
        content: [],
        items: [],
      };
    }

    // Fetch details in parallel for each pattern on the current page
    const detailList = await Promise.all(
      summaryPage.content.map(async (item) => {
        try {
          return await slotPatternApi.getById(item.id);
        } catch {
          return {
            ...item,
            slotSections: [],
          } as SlotPatternDetailDTO;
        }
      })
    );

    return {
      ...summaryPage,
      content: detailList,
      items: detailList,
    };
  },

  /**
   * Saves a SlotPattern along with its weekly SlotSections.
   * Handles creating new patterns or updating existing patterns,
   * syncing sections (create, update, delete) transactionally from the UI perspective.
   */
  saveWithSections: async (
    values: SlotPatternFormValues
  ): Promise<SlotPatternDetailDTO> => {
    const isEdit = !!values.id;

    const patternPayload: SlotPatternRequestDTO = {
      code: values.code.trim(),
      name: values.name.trim(),
      academyBrandId: values.academyBrandId || null,
      departmentId: values.departmentId || null,
      isActive: values.isActive ?? true,
    };

    let pattern: SlotPatternDetailDTO;
    if (isEdit) {
      pattern = await slotPatternApi.update(values.id!, patternPayload);
    } else {
      pattern = await slotPatternApi.create(patternPayload);
    }

    const patternId = pattern.id;

    // Collect all desired sections from the form, sorted chronologically per day
    const desiredSections: Array<{
      id?: number;
      dayOfWeek: DayOfWeek;
      sectionNo: number;
      startTime: string;
      endTime: string;
    }> = [];

    const weekdaysList = Object.keys(values.schedule) as DayOfWeek[];
    for (const day of weekdaysList) {
      const dayState = values.schedule[day];
      if (!dayState || !dayState.active) continue;

      // Sort sections by startTime
      const sorted = [...dayState.sections].sort((a, b) =>
        a.startTime.localeCompare(b.startTime)
      );

      sorted.forEach((sec, idx) => {
        desiredSections.push({
          id: sec.id,
          dayOfWeek: day,
          sectionNo: idx + 1,
          startTime: formatTimeForApi(sec.startTime),
          endTime: formatTimeForApi(sec.endTime),
        });
      });
    }

    if (isEdit) {
      // Fetch fresh existing sections to determine removals/updates
      const freshDetail = await slotPatternApi.getById(patternId);
      const existingSections = freshDetail.slotSections || [];

      const desiredIds = new Set(
        desiredSections.map((s) => s.id).filter((id): id is number => id !== undefined)
      );

      // 1. Delete removed sections first
      const toDelete = existingSections.filter((s) => !desiredIds.has(s.id));
      for (const s of toDelete) {
        await slotSectionApi.delete(s.id);
      }

      // 2. Separate into existing updates and new additions
      const toUpdate = desiredSections.filter((s) => s.id !== undefined);
      const toCreate = desiredSections.filter((s) => s.id === undefined);

      // Update existing
      for (const s of toUpdate) {
        await slotSectionApi.update(s.id!, {
          slotPatternId: patternId,
          dayOfWeek: s.dayOfWeek,
          sectionNo: s.sectionNo,
          startTime: s.startTime,
          endTime: s.endTime,
          isActive: true,
        });
      }

      // Create new
      for (const s of toCreate) {
        await slotSectionApi.create({
          slotPatternId: patternId,
          dayOfWeek: s.dayOfWeek,
          sectionNo: s.sectionNo,
          startTime: s.startTime,
          endTime: s.endTime,
          isActive: true,
        });
      }
    } else {
      // On create, simply add all sections
      for (const s of desiredSections) {
        await slotSectionApi.create({
          slotPatternId: patternId,
          dayOfWeek: s.dayOfWeek,
          sectionNo: s.sectionNo,
          startTime: s.startTime,
          endTime: s.endTime,
          isActive: true,
        });
      }
    }

    // Return the final fresh detail with all sections populated
    return await slotPatternApi.getById(patternId);
  },
};
