import axiosInstance from "@/shared/api/axios";
import type {
  AnswerResponse,
  CreateAnswerRequest,
  CreateQuestionRequest,
  CreateReportRequest,
  CreateTagRequest,
  ForumStatsResponse,
  ForumTrendResponse,
  InstructorReviewRequest,
  LockQuestionRequest,
  MediaUploadResponse,
  ModerationAction,
  ModerationDecisionResponse,
  PageResponse,
  QuestionDetailResponse,
  QuestionListParams,
  QuestionSummaryResponse,
  ReportResponse,
  ReportStatus,
  ReportTargetType,
  TagResponse,
  ToggleReactionResponse,
  TrendRange,
  UpdateAnswerRequest,
  UpdateQuestionRequest,
} from "../types/forum.types";

export const forumApi = {
  getStats: async (): Promise<ForumStatsResponse> => {
    const response = await axiosInstance.get<ForumStatsResponse>("/forum/stats");
    return response.data;
  },

  getTrend: async (range: TrendRange = "7d"): Promise<ForumTrendResponse> => {
    const response = await axiosInstance.get<ForumTrendResponse>("/forum/stats/trend", {
      params: { range },
    });
    return response.data;
  },

  getTags: async (): Promise<TagResponse[]> => {
    const response = await axiosInstance.get<TagResponse[]>("/forum/tags");
    return response.data;
  },

  getPagedTags: async (
    params: { q?: string; page?: number; size?: number } = {},
  ): Promise<PageResponse<TagResponse>> => {
    const response = await axiosInstance.get<PageResponse<TagResponse>>("/forum/tags/paged", {
      params,
    });
    return response.data;
  },

  createTag: async (payload: CreateTagRequest): Promise<TagResponse> => {
    const response = await axiosInstance.post<TagResponse>("/forum/tags", payload);
    return response.data;
  },

  updateTag: async (id: number, payload: CreateTagRequest): Promise<TagResponse> => {
    const response = await axiosInstance.put<TagResponse>(`/forum/tags/${id}`, payload);
    return response.data;
  },

  deleteTag: async (id: number): Promise<void> => {
    await axiosInstance.delete(`/forum/tags/${id}`);
  },

  getQuestions: async (
    params: QuestionListParams = {},
  ): Promise<PageResponse<QuestionSummaryResponse>> => {
    const response = await axiosInstance.get<PageResponse<QuestionSummaryResponse>>(
      "/forum/questions",
      { params },
    );
    return response.data;
  },

  getQuestionDetail: async (id: number): Promise<QuestionDetailResponse> => {
    const response = await axiosInstance.get<QuestionDetailResponse>(`/forum/questions/${id}`);
    return response.data;
  },

  createQuestion: async (payload: CreateQuestionRequest): Promise<QuestionDetailResponse> => {
    const response = await axiosInstance.post<QuestionDetailResponse>("/forum/questions", payload);
    return response.data;
  },

  updateQuestion: async (
    id: number,
    payload: UpdateQuestionRequest,
  ): Promise<QuestionDetailResponse> => {
    const response = await axiosInstance.put<QuestionDetailResponse>(
      `/forum/questions/${id}`,
      payload,
    );
    return response.data;
  },

  deleteQuestion: async (id: number): Promise<void> => {
    await axiosInstance.delete(`/forum/questions/${id}`);
  },

  getAnswersByQuestion: async (
    questionId: number,
    params: { page?: number; size?: number } = {},
  ): Promise<PageResponse<AnswerResponse>> => {
    const response = await axiosInstance.get<PageResponse<AnswerResponse>>(
      `/forum/questions/${questionId}/answers`,
      { params },
    );
    return response.data;
  },

  createAnswer: async (
    questionId: number,
    payload: CreateAnswerRequest,
  ): Promise<AnswerResponse> => {
    const response = await axiosInstance.post<AnswerResponse>(
      `/forum/questions/${questionId}/answers`,
      payload,
    );
    return response.data;
  },

  updateAnswer: async (
    answerId: number,
    payload: UpdateAnswerRequest,
  ): Promise<AnswerResponse> => {
    const response = await axiosInstance.put<AnswerResponse>(
      `/forum/answers/${answerId}`,
      payload,
    );
    return response.data;
  },

  deleteAnswer: async (answerId: number): Promise<void> => {
    await axiosInstance.delete(`/forum/answers/${answerId}`);
  },

  toggleAcceptAnswer: async (answerId: number): Promise<AnswerResponse> => {
    const response = await axiosInstance.patch<AnswerResponse>(`/forum/answers/${answerId}/accept`);
    return response.data;
  },

  instructorReviewAnswer: async (
    answerId: number,
    payload: InstructorReviewRequest,
  ): Promise<AnswerResponse> => {
    const response = await axiosInstance.patch<AnswerResponse>(
      `/forum/answers/${answerId}/instructor-review`,
      payload,
    );
    return response.data;
  },

  toggleQuestionVote: async (id: number): Promise<ToggleReactionResponse> => {
    const response = await axiosInstance.post<ToggleReactionResponse>(`/forum/questions/${id}/vote`);
    return response.data;
  },

  toggleQuestionStuck: async (id: number): Promise<ToggleReactionResponse> => {
    const response = await axiosInstance.post<ToggleReactionResponse>(`/forum/questions/${id}/stuck`);
    return response.data;
  },

  toggleAnswerVote: async (answerId: number): Promise<ToggleReactionResponse> => {
    const response = await axiosInstance.post<ToggleReactionResponse>(
      `/forum/answers/${answerId}/vote`,
    );
    return response.data;
  },

  uploadForumImage: async (file: File): Promise<string> => {
    const formData = new FormData();
    formData.append("file", file);
    const response = await axiosInstance.post<MediaUploadResponse>(
      "/forum/media/upload",
      formData,
      {
        headers: {
          "Content-Type": "multipart/form-data",
        },
      },
    );
    return response.data.url;
  },

  lockOrUnlockQuestion: async (
    id: number,
    payload: LockQuestionRequest,
  ): Promise<QuestionDetailResponse> => {
    const response = await axiosInstance.patch<QuestionDetailResponse>(
      `/forum/questions/${id}/lock`,
      payload,
    );
    return response.data;
  },

  createReport: async (payload: CreateReportRequest): Promise<ReportResponse> => {
    const response = await axiosInstance.post<ReportResponse>("/forum/reports", payload);
    return response.data;
  },

  getModerationReports: async (status: ReportStatus = "PENDING"): Promise<ReportResponse[]> => {
    const response = await axiosInstance.get<ReportResponse[]>("/forum/moderation/reports", {
      params: { status },
    });
    return response.data;
  },

  getPendingReportCount: async (): Promise<number> => {
    const response = await axiosInstance.get<number>("/forum/moderation/pending-count");
    return response.data;
  },

  processModerationTarget: async (
    targetType: ReportTargetType,
    targetId: number,
    action: ModerationAction,
  ): Promise<ModerationDecisionResponse> => {
    const response = await axiosInstance.patch<ModerationDecisionResponse>(
      `/forum/moderation/targets/${targetType}/${targetId}`,
      { action },
    );
    return response.data;
  },
};

