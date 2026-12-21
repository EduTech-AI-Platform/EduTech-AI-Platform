import type { AxiosInstance } from "axios";
import axiosInstance from "@/shared/api/axios";
import type {
  AttemptAnswerInput,
  AttemptCodeRunDTO,
  AttemptCodeRunRequest,
  AttemptFileSubmissionDTO,
  AttemptFileUploadRequest,
  AttemptFileUploadResponse,
  AttemptDTO,
  AttemptSaveResult,
  FaceReferenceDTO,
  FaceVerificationSettingsDTO,
  WindowProctoringStats,
} from "@/features/testmanagement/types/attempt";

export interface AttemptApi {
  requestFileUpload?: (attemptId: string, request: AttemptFileUploadRequest) => Promise<AttemptFileUploadResponse>;
  completeFileUpload?: (attemptId: string, uploadId: string) => Promise<AttemptFileSubmissionDTO>;
  getFileSubmission?: (attemptId: string) => Promise<AttemptFileSubmissionDTO>;
  downloadSubmissionFile?: (attemptId: string) => Promise<{ url: string; expiresAt: string }>;
  start: (assessmentId: string) => Promise<AttemptDTO>;
  getAttempt?: (attemptId: string) => Promise<AttemptDTO>;
  prepare: (assessmentId: string) => Promise<AttemptDTO>;
  begin: (attemptId: string) => Promise<AttemptDTO>;
  getFaceVerificationSettings: (assessmentId: string) => Promise<FaceVerificationSettingsDTO>;
  getFaceReference: (attemptId: string) => Promise<FaceReferenceDTO>;
  registerFaceReference: (attemptId: string, embedding: number[], modelVersion: string) => Promise<FaceReferenceDTO>;
  save: (
    attemptId: string,
    answers: AttemptAnswerInput[],
    windowProctoring?: WindowProctoringStats,
  ) => Promise<AttemptSaveResult>;
  submit: (
    attemptId: string,
    answers: AttemptAnswerInput[],
    windowProctoring?: WindowProctoringStats,
  ) => Promise<AttemptDTO>;
  runCode: (
    attemptId: string,
    questionId: string,
    request: AttemptCodeRunRequest,
  ) => Promise<AttemptCodeRunDTO>;
}

export function createAttemptApi(client: AxiosInstance): AttemptApi {
  return {
    requestFileUpload: async (id, request) => (await client.post<AttemptFileUploadResponse>(`/v1/attempts/${id}/submission/uploads`, request)).data,
    completeFileUpload: async (id, uploadId) => (await client.post<AttemptFileSubmissionDTO>(`/v1/attempts/${id}/submission/uploads/${uploadId}/complete`)).data,
    getFileSubmission: async (id) => (await client.get<AttemptFileSubmissionDTO>(`/v1/attempts/${id}/submission`)).data,
    downloadSubmissionFile: async (id) => (await client.get<{ url: string; expiresAt: string }>(`/v1/attempts/${id}/submission/download`)).data,
    start: async (assessmentId) => {
      const response = await client.post<AttemptDTO>(
        "/v1/assessment/" + assessmentId + "/attempts",
      );
      return response.data;
    },
    getAttempt: async (attemptId) => (
      await client.get<AttemptDTO>(`/v1/attempts/${attemptId}`)
    ).data,
    prepare: async (assessmentId) => {
      const response = await client.post<AttemptDTO>(
        "/v1/assessment/" + assessmentId + "/attempts/prepare",
      );
      return response.data;
    },
    begin: async (attemptId) => {
      const response = await client.post<AttemptDTO>("/v1/attempts/" + attemptId + "/begin");
      return response.data;
    },
    getFaceVerificationSettings: async (assessmentId) => {
      const response = await client.get<FaceVerificationSettingsDTO>(
        "/v1/monitoring-configs/assessments/" + assessmentId + "/face-verification-settings",
      );
      return response.data;
    },
    getFaceReference: async (attemptId) => {
      const response = await client.get<FaceReferenceDTO>("/v1/attempts/" + attemptId + "/face-reference");
      return response.data;
    },
    registerFaceReference: async (attemptId, embedding, modelVersion) => {
      const response = await client.put<FaceReferenceDTO>(
        "/v1/attempts/" + attemptId + "/face-reference",
        { embedding, modelVersion },
      );
      return response.data;
    },
    save: async (attemptId, answers, windowProctoring) => {
      const response = await client.put<AttemptSaveResult>(
        "/v1/attempts/" + attemptId + "/answers",
        { answers, ...(windowProctoring && { windowProctoring }) },
      );
      return response.data;
    },
    submit: async (attemptId, answers, windowProctoring) => {
      const response = await client.post<AttemptDTO>(
        "/v1/attempts/" + attemptId + "/submit",
        { answers, ...(windowProctoring && { windowProctoring }) },
      );
      return response.data;
    },
    runCode: async (attemptId, questionId, request) => {
      const response = await client.post<AttemptCodeRunDTO>(
        "/v1/attempts/" + attemptId + "/questions/" + questionId + "/run",
        request,
      );
      return response.data;
    },
  };
}

export const attemptApi = createAttemptApi(axiosInstance);
