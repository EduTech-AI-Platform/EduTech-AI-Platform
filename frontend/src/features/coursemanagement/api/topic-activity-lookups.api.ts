import axiosInstance from "@/shared/api/axios";
import { createBaseApiService } from "@/shared/api/base-service.api";
import type { PageResponse, Pagination } from "@/shared/types/common/pageable";
import type { DeliveryTypeSummaryDTO } from "../types/delivery-type.types";
import type { TopicSummaryDTO } from "../types/topic.types";
import type { TrainingFormatDTO } from "../types/training-format.types";
import type {
  TopicSessionDetailDTO,
  TopicSessionFilterDTO,
  TopicSessionOptionDTO,
  TopicSessionTreeDTO,
} from "../types/topic-activity.types";
import { deliveryTypeApi } from "./delivery-type.api";
import { trainingFormatApi } from "./training-format.api";

export const topicActivityQueryKeys = {
  topics: ["topics-activity-select"] as const,
  deliveryTypes: ["delivery-types-select"] as const,
  trainingFormats: ["training-formats-select"] as const,
  chapterTree: (topicId: number) => ["topic-activity-chapter-tree", topicId] as const,
  session: (sessionId: number) => ["topic-activity-session", sessionId] as const,
};

const sessionLookupApi = createBaseApiService<
  TopicSessionTreeDTO,
  TopicSessionFilterDTO
>({ path: "/v1/topic-session" });

async function getAllPages<T>(
  loadPage: (pagination: Pagination) => Promise<PageResponse<T>>,
): Promise<T[]> {
  const items: T[] = [];
  let page = 0;
  let totalPages = 1;

  while (page < totalPages) {
    const response = await loadPage({ page, size: 100, sort: "id,asc" });
    items.push(...response.content);
    totalPages = response.totalPages;
    page += 1;
  }

  return items;
}

export function getActivityTopics(): Promise<TopicSummaryDTO[]> {
  // Call the real endpoint; Activity writes must never use Topic preview fallback.
  return getAllPages(async (pagination) => {
    const response = await axiosInstance.get<PageResponse<TopicSummaryDTO>>(
      "/v1/topics",
      { params: pagination },
    );
    return response.data;
  });
}

export function getActiveDeliveryTypes(): Promise<DeliveryTypeSummaryDTO[]> {
  return getAllPages((pagination) =>
    deliveryTypeApi.getPage(pagination, undefined, { isActive: true }),
  );
}

export function getActiveTrainingFormats(): Promise<TrainingFormatDTO[]> {
  return getAllPages((pagination) =>
    trainingFormatApi.getPage(pagination, undefined, { isActive: true }),
  );
}

export async function getSessionById(
  id: number | string,
): Promise<TopicSessionDetailDTO> {
  const response = await axiosInstance.get<TopicSessionDetailDTO>(
    `/v1/topic-session/${id}`,
  );
  return response.data;
}

export async function getSessionOptionsPage(
  pagination: Pagination,
  search?: string,
  filter?: TopicSessionFilterDTO,
): Promise<PageResponse<TopicSessionOptionDTO>> {
  const response = await sessionLookupApi.getPage(pagination, search, filter);
  const content = response.content.map((session) => ({
    ...session,
    label: `${session.topicName} / ${session.chapterName} / Session ${session.sessionNo}`,
  }));

  return { ...response, content, items: content };
}
