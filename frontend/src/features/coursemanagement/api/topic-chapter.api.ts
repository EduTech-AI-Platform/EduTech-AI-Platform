// ponytail: minimal API client relying on createBaseApiService with mock fallback for empty DB
import { createBaseApiService } from "@/shared/api/base-service.api";
import type { BaseDTO, BaseFilter } from "@/shared/types/common/base";
import type { PageResponse } from "@/shared/types/common/pageable";
import type { Pagination } from "@/shared/types";
import mockActivityData from "../data/topic-activity.json";

export interface TopicChapterDTO extends BaseDTO {
  id?: number;
  topicId: number;
  topicName?: string;
  orderNo: number;
  name: string;
  isActive?: boolean;
  createdAt?: string;
  updatedAt?: string;
  createdBy?: number;
  updatedBy?: number;
}

export interface TopicChapterFilter extends Partial<BaseFilter> {
  topicId?: number;
  search?: string;
  isActive?: boolean;
}

interface MockChapterJson {
  id: number;
  topicId: number;
  topicName?: string;
  orderNo: number;
  name: string;
  isActive?: boolean;
}

const baseTopicChapterService = createBaseApiService<TopicChapterDTO, TopicChapterFilter>({
  path: "/v1/topic-chapter",
});

const defaultMockChapters: TopicChapterDTO[] = (mockActivityData as unknown as MockChapterJson[]).map((c) => ({
  id: c.id,
  topicId: c.topicId,
  topicName: c.topicName,
  orderNo: c.orderNo,
  name: c.name,
  isActive: c.isActive ?? true,
  createdAt: new Date().toISOString(),
}));

const localChapters: TopicChapterDTO[] = [...defaultMockChapters];

export const topicChapterApi = {
  ...baseTopicChapterService,

  getPage: async (
    pagination: Pagination,
    search?: string,
    filter?: TopicChapterFilter,
  ): Promise<PageResponse<TopicChapterDTO>> => {
    try {
      const res = await baseTopicChapterService.getPage(pagination, search, filter);
      if (res && Array.isArray(res.content) && res.content.length > 0) {
        return res;
      }
    } catch (err) {
      console.warn("Backend topic-chapter API empty or unavailable, using fallback chapters:", err);
    }

    let items = [...localChapters];
    if (search && search.trim()) {
      const q = search.toLowerCase().trim();
      items = items.filter((c) => c.name.toLowerCase().includes(q));
    }
    const page = pagination.page ?? 0;
    const size = pagination.size ?? 30;
    const start = page * size;
    const content = items.slice(start, start + size);

    const totalPages = Math.ceil(items.length / size) || 1;
    return {
      content,
      items: content,
      page,
      size,
      totalPages,
      totalElements: items.length,
      hasNext: page < totalPages - 1,
      hasPrevious: page > 0,
    };
  },

  create: async (data: TopicChapterDTO): Promise<TopicChapterDTO> => {
    const saved = await baseTopicChapterService.create(data);
    if (saved && saved.id) {
      localChapters.push(saved);
    }
    return saved;
  },
};

