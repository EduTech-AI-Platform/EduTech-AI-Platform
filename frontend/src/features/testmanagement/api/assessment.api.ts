import axiosInstance from "@/shared/api/axios";
import type {
  AssessmentDTO,
  AssessmentCreateRequest,
  AssessmentPageResponse,
  AssessmentUpdateRequest,
  AssessmentAvailabilityRequest,
  AssessmentAvailabilityResponse,
  AssessmentQuestionCandidate,
  AssessmentQuestionCandidateFilter,
  AssessmentQuestionCandidatePage,
  AssessmentQuestionSelectionRequest,
  AssessmentCustomQuestionRequest,
  QuestionType,
  QuestionBankStatus,
  AssessmentBankQuestionStats,
} from "@/features/testmanagement/types";

const path = "/v1/assessment";
const FILTER_RESULTS_PAGE_SIZE = 100;

export interface QuestionBankOption {
  id: string;
  name: string;
  status: QuestionBankStatus;
  questionType: QuestionType;
}

export const assessmentApi = {
  getReviewAvailability: async (id: string, departmentId: number, candidateGroupId?: string): Promise<{ hasSubmittedAttempts: boolean; eligibleSubmissionCount?: number }> =>
    (await axiosInstance.get<{ hasSubmittedAttempts: boolean; eligibleSubmissionCount?: number }>(`/v1/review-sources/${encodeURIComponent(id)}/availability`, { params: { departmentId, candidateGroupId } })).data,

  getAll: async (params: { page: number; size: number; search?: string; sort?: string; hasSubmittedAttempts?: boolean }): Promise<AssessmentPageResponse> => {
    const response = await axiosInstance.get<AssessmentPageResponse>(path, { params });
    return response.data;
  },
  getAllForFilters: async (params: { search?: string; sort?: string; hasSubmittedAttempts?: boolean }): Promise<AssessmentDTO[]> => {
    const firstPage = await assessmentApi.getAll({
      page: 0,
      size: FILTER_RESULTS_PAGE_SIZE,
      search: params.search,
      sort: params.sort,
      hasSubmittedAttempts: params.hasSubmittedAttempts,
    });
    const pages = [firstPage];

    for (let page = 1; page < firstPage.totalPages; page += 1) {
      pages.push(await assessmentApi.getAll({
        page,
        size: FILTER_RESULTS_PAGE_SIZE,
        search: params.search,
        sort: params.sort,
        hasSubmittedAttempts: params.hasSubmittedAttempts,
      }));
    }

    return pages.flatMap((response) => response.content);
  },
  getById: async (id: string): Promise<AssessmentDTO> => {
    const response = await axiosInstance.get<AssessmentDTO>(path + "/" + id);
    return response.data;
  },
  getVersions: async (id: string): Promise<AssessmentDTO[]> => {
    const response = await axiosInstance.get<AssessmentDTO[]>(path + "/" + id + "/versions");
    return response.data;
  },
  create: async (payload: AssessmentCreateRequest): Promise<AssessmentDTO> => {
    const response = await axiosInstance.post<AssessmentDTO>(path, payload);
    return response.data;
  },
  checkAvailability: async (payload: AssessmentAvailabilityRequest): Promise<AssessmentAvailabilityResponse> => {
    const response = await axiosInstance.post<AssessmentAvailabilityResponse>(path + "/availability", payload);
    return response.data;
  },
  getBankQuestionStats: async (bankIds: string[]): Promise<AssessmentBankQuestionStats[]> => {
    const batches: string[][] = [];
    for (let index = 0; index < bankIds.length; index += 100) batches.push(bankIds.slice(index, index + 100));
    const responses = await Promise.all(batches.map((bankIdBatch) =>
      axiosInstance.post<AssessmentBankQuestionStats[]>(path + "/question-bank-stats", { bankIds: bankIdBatch }),
    ));
    return responses.flatMap((response) => response.data);
  },
  getQuestionCandidates: async (id: string, filter: AssessmentQuestionCandidateFilter): Promise<AssessmentQuestionCandidatePage> => {
    const response = await axiosInstance.get<AssessmentQuestionCandidatePage>(path + "/" + id + "/question-candidates", {
      params: filter,
    });
    return response.data;
  },
  getSelectedQuestions: async (id: string): Promise<AssessmentQuestionCandidate[]> => {
    const response = await axiosInstance.get<AssessmentQuestionCandidate[]>(path + "/" + id + "/questions");
    return response.data;
  },
  createCustomQuestion: async (id: string, payload: AssessmentCustomQuestionRequest): Promise<AssessmentQuestionCandidate> => {
    const response = await axiosInstance.post<AssessmentQuestionCandidate>(path + "/" + id + "/custom-questions", payload);
    return response.data;
  },
  saveSelectedQuestions: async (id: string, payload: AssessmentQuestionSelectionRequest): Promise<AssessmentQuestionCandidate[]> => {
    const response = await axiosInstance.put<AssessmentQuestionCandidate[]>(path + "/" + id + "/questions", payload);
    return response.data;
  },
  fillRandomQuestions: async (id: string): Promise<AssessmentQuestionCandidate[]> => {
    const response = await axiosInstance.post<AssessmentQuestionCandidate[]>(path + "/" + id + "/questions/random-fill");
    return response.data;
  },
  duplicate: async (id: string): Promise<AssessmentDTO> => {
    const response = await axiosInstance.post<AssessmentDTO>(path + "/" + id + "/duplicate");
    return response.data;
  },
  publish: async (id: string): Promise<AssessmentDTO> => {
    const response = await axiosInstance.post<AssessmentDTO>(path + "/" + id + "/publish");
    return response.data;
  },
  update: async (id: string, payload: AssessmentUpdateRequest): Promise<AssessmentDTO> => {
    const response = await axiosInstance.put<AssessmentDTO>(path + "/" + id, payload);
    return response.data;
  },
  delete: async (id: string): Promise<void> => {
    await axiosInstance.delete(path + "/" + id);
  },
  getBankOptions: async (questionTypes: QuestionType | QuestionType[]): Promise<QuestionBankOption[]> => {
    const getBanksForType = async (questionType: QuestionType): Promise<QuestionBankOption[]> => {
      const getTypedPage = async (page: number) => {
        const response = await axiosInstance.get<{ content: QuestionBankOption[]; totalPages: number }>("/v1/question-banks", {
          params: { page, size: 100, status: "PUBLISHED", questionType },
        });
        return response.data;
      };
      const firstPage = await getTypedPage(0);
      const banks = [...firstPage.content];
      for (let page = 1; page < firstPage.totalPages; page += 1) {
        banks.push(...(await getTypedPage(page)).content);
      }
      return banks;
    };

    const types = Array.isArray(questionTypes) ? questionTypes : [questionTypes];
    const banksByType = await Promise.all(types.map(getBanksForType));
    const uniqueBanks = new Map<string, QuestionBankOption>();
    banksByType.flat().forEach((bank) => uniqueBanks.set(bank.id, bank));
    return [...uniqueBanks.values()];
  },
};
