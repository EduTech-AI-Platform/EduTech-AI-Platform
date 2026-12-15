import axiosInstance from "@/shared/api/axios";
import type {
  ClassTopicSummaryDTO,
  ClassTopicMarkResponseDTO,
  SaveTopicMarkItem,
} from "../types/topic-mark.types";

export const topicMarkQueryKeys = {
  all: ["class-topic-marks"] as const,
  classTopics: (classId: number) => [...topicMarkQueryKeys.all, "topics", classId] as const,
  gradebook: (classId: number, topicId: number) =>
    [...topicMarkQueryKeys.all, "gradebook", classId, topicId] as const,
};

export const topicMarkApi = {
  getClassTopics: async (classId: number): Promise<ClassTopicSummaryDTO[]> => {
    const res = await axiosInstance.get<ClassTopicSummaryDTO[]>(
      `/v1/training-classes/${classId}/topics`
    );
    return res.data;
  },

  getClassTopicMarks: async (
    classId: number,
    topicId: number
  ): Promise<ClassTopicMarkResponseDTO> => {
    const res = await axiosInstance.get<ClassTopicMarkResponseDTO>(
      `/v1/training-classes/${classId}/topics/${topicId}/marks`
    );
    return res.data;
  },

  saveTopicMarks: async (
    classId: number,
    topicId: number,
    items: SaveTopicMarkItem[]
  ): Promise<ClassTopicMarkResponseDTO> => {
    const res = await axiosInstance.put<ClassTopicMarkResponseDTO>(
      `/v1/training-classes/${classId}/topics/${topicId}/marks`,
      items
    );
    return res.data;
  },
};
