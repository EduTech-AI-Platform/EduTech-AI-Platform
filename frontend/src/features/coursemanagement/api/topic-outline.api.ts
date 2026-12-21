import axiosInstance from "@/shared/api/axios";
import type {
  TopicActivityDetailsData,
  TopicChapterTreeDTO,
  TopicOutlineChapter,
} from "../types/topic-activity.types";
import { buildTopicActivityDetails } from "../utils/topic-activity.utils";

export async function getTopicChapterTree(
  topicId: number,
): Promise<TopicChapterTreeDTO[]> {
  const response = await axiosInstance.get<TopicChapterTreeDTO[]>(
    `/v1/topic-chapter/tree/${topicId}`,
  );
  return response.data;
}

export function transformTreeToDetailsData(
  tree: TopicChapterTreeDTO[],
): TopicActivityDetailsData {
  const chapters: TopicOutlineChapter[] = [...(tree || [])]
    .sort((left, right) => left.orderNo - right.orderNo || left.id - right.id)
    .map((chapter) => ({
      ...chapter,
      sessions: [...(chapter.sessions || [])]
        .sort((left, right) =>
          left.sessionNo - right.sessionNo || left.id - right.id,
        )
        .map((session) => ({
          ...session,
          activities: [...(session.activities || [])].sort(
            (left, right) => left.orderNo - right.orderNo || left.id - right.id,
          ),
        })),
    }));

  return buildTopicActivityDetails(chapters);
}

export async function loadTopicActivityDetails(
  topicId: number,
): Promise<TopicActivityDetailsData> {
  const tree = await getTopicChapterTree(topicId);
  return transformTreeToDetailsData(tree);
}

export interface TopicOutlineReorderPayload {
  chapters: {
    chapterId: number;
    sessions: {
      sessionId: number;
      activityIds: number[];
    }[];
  }[];
}

export async function reorderOutline(
  topicId: number,
  payload: TopicOutlineReorderPayload,
): Promise<TopicChapterTreeDTO[]> {
  const response = await axiosInstance.put<TopicChapterTreeDTO[]>(
    `/v1/topics/${topicId}/outline/order`,
    payload,
  );
  return response.data;
}

