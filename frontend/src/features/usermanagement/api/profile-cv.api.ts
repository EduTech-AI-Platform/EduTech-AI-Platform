import axios from "@/shared/api/axios";

export type ProfileCvStatus =
  | "QUEUED" | "SCANNING" | "COMPLETED" | "OCR_REQUIRED"
  | "NEEDS_REVIEW" | "FAILED" | "PROFILE_NOT_REQUESTED";

export interface ProfileCv {
  documentId: string;
  filename: string;
  uploadedAt: string;
  status: ProfileCvStatus;
  profile: {
    skills: string[];
    projects: { description: string; startMonth?: string | null; endMonth?: string | null }[];
  } | null;
}

export const profileCvApi = {
  async current(signal?: AbortSignal) {
    const response = await axios.get<ProfileCv>("/v1/cvs/me", { signal });
    return response.status === 204 ? null : response.data;
  },
  async upload(file: File) {
    const form = new FormData();
    form.append("file", file);
    await axios.post("/v1/cvs", form, {
      headers: { "Content-Type": "multipart/form-data" },
    });
  },
  async remove(documentId: string) {
    await axios.delete(`/v1/cvs/me/${encodeURIComponent(documentId)}`);
  },
};
