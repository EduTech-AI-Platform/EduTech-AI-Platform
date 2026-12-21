import axiosInstance from "@/shared/api/axios";
import { guestAxios } from "@/features/testmanagement/api/guestAxios";

export interface QuestionMediaUpload {
  id: string;
  contentType: string;
  sizeBytes: number;
}

export async function uploadQuestionMedia(file: File): Promise<QuestionMediaUpload> {
  const body = new FormData();
  body.append("file", file);
  const response = await axiosInstance.post<QuestionMediaUpload>("/v1/questions/media/uploads", body, {
    headers: { "Content-Type": "multipart/form-data" },
  });
  return response.data;
}

export async function getQuestionMedia(id: string, context: Record<string, string> = {}, guest = false) {
  const response = await (guest ? guestAxios : axiosInstance).get<{ url: string; contentType: string }>(`/v1/questions/media/${id}`, { params: context });
  return response.data;
}

let pendingUploads = 0;
const errors = new Set<string>();
export function hasPendingQuestionMediaUploads() { return pendingUploads > 0 || errors.size > 0; }
export function changePendingQuestionMediaUploads(amount: number) { pendingUploads += amount; }
export function setQuestionMediaUploadError(id: string, failed: boolean) { if (failed) errors.add(id); else errors.delete(id); }
