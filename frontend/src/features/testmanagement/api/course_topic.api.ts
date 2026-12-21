import axiosInstance from "@/shared/api/axios";
import type { CourseTopic, CourseTopicAssessment, CourseTopicPage } from "../types/course_topic";

export const courseTopicApi = {
  getPage: async (page: number, search: string, signal?: AbortSignal): Promise<CourseTopicPage> =>
    (await axiosInstance.get<CourseTopicPage>("/topics", {
      params: { page, size: 20, search: search || undefined, status: "ACTIVE", isActive: true, sort: "name,asc" }, signal,
    })).data,
  getById: async (id: number, signal?: AbortSignal): Promise<CourseTopic> =>
    (await axiosInstance.get<CourseTopic>(`/topics/${id}`, { signal })).data,
  getAssessments: async (topicId: number, signal?: AbortSignal): Promise<CourseTopicAssessment[]> =>
    (await axiosInstance.get<CourseTopicAssessment[]>(`/topic-assessments/by-topic/${topicId}`, { signal })).data,
};
