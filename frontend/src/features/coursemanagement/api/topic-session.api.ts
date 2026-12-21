// ponytail: minimal API client relying on createBaseApiService with mock fallback for empty DB
import { createBaseApiService } from "@/shared/api/base-service.api";
import type { BaseDTO, BaseFilter } from "@/shared/types/common/base";
import type { PageResponse } from "@/shared/types/common/pageable";
import type { Pagination } from "@/shared/types";
import mockActivityData from "../data/topic-activity.json";

export interface TopicSessionDTO extends BaseDTO {
  id?: number;
  chapterId: number;
  chapterName?: string;
  topicId?: number;
  topicName?: string;
  sessionNo?: number;
  orderNo?: number;
  content?: string;
  note?: string;
  isActive?: boolean;
  createdAt?: string;
  updatedAt?: string;
  createdBy?: number;
  updatedBy?: number;
}

export interface TopicSessionFilter extends Partial<BaseFilter> {
  chapterId?: number;
  topicId?: number;
  search?: string;
  isActive?: boolean;
}

interface MockSessionJson {
  id: number;
  chapterId: number;
  chapterName?: string;
  topicId?: number;
  topicName?: string;
  sessionNo: number;
  content: string;
  note?: string | null;
  isActive?: boolean;
}

interface MockChapterWithSessions {
  sessions?: MockSessionJson[];
}

const baseTopicSessionService = createBaseApiService<TopicSessionDTO, TopicSessionFilter>({
  path: "/v1/topic-session",
});

const defaultMockSessions: TopicSessionDTO[] = (mockActivityData as unknown as MockChapterWithSessions[]).flatMap((c) =>
  (c.sessions || []).map((s) => ({
    id: s.id,
    chapterId: s.chapterId,
    chapterName: s.chapterName,
    topicId: s.topicId,
    topicName: s.topicName,
    sessionNo: s.sessionNo,
    content: s.content,
    note: s.note || "",
    isActive: s.isActive ?? true,
    createdAt: new Date().toISOString(),
  }))
);

const localSessions: TopicSessionDTO[] = [...defaultMockSessions];

export const topicSessionApi = {
  ...baseTopicSessionService,

  getPage: async (
    pagination: Pagination,
    search?: string,
    filter?: TopicSessionFilter,
  ): Promise<PageResponse<TopicSessionDTO>> => {
    try {
      const res = await baseTopicSessionService.getPage(pagination, search, filter);
      if (res && Array.isArray(res.content) && res.content.length > 0) {
        return res;
      }
    } catch (err) {
      console.warn("Backend topic-session API empty or unavailable, using fallback sessions:", err);
    }

    let items = [...localSessions];
    if (search && search.trim()) {
      const q = search.toLowerCase().trim();
      items = items.filter(
        (s) =>
          (s.content && s.content.toLowerCase().includes(q)) ||
          (s.chapterName && s.chapterName.toLowerCase().includes(q)),
      );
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

  create: async (data: TopicSessionDTO): Promise<TopicSessionDTO> => {
    const saved = await baseTopicSessionService.create(data);
    if (saved && saved.id) {
      localSessions.push(saved);
    }
    return saved;
  },
};

