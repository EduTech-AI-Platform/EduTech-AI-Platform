import axios from "axios";
import axiosInstance from "@/shared/api/axios";
import type {
  CertificateResponse,
  CertificateVerificationResponse,
  StudioCertificateFilters,
} from "@/features/coursemanagement/types/certificate.types";

const API_BASE_URL = import.meta.env.VITE_API_URL || "/api";
const CERTIFICATES_BASE = "/v1/certificates";
const ONLINE_COURSES_BASE = "/v1/online-courses";
const STUDIO_CERTIFICATES_BASE = "/v1/studio/certificates";

const publicAxios = axios.create({
  baseURL: API_BASE_URL,
  headers: {
    "Content-Type": "application/json",
  },
});

const isApiEnvelope = (
  value: unknown,
): value is { status: number; message: string; data: unknown } =>
  typeof value === "object" &&
  value !== null &&
  !Array.isArray(value) &&
  "status" in value &&
  "message" in value &&
  "data" in value;

publicAxios.interceptors.response.use((response) => {
  if (isApiEnvelope(response.data)) {
    response.data = response.data.data;
  }
  return response;
});

export function buildPublicVerifyUrl(certificateCode: string): string {
  const path = `/certificates/verify/${encodeURIComponent(certificateCode)}`;
  if (typeof window !== "undefined" && window.location?.origin) {
    return `${window.location.origin}${path}`;
  }
  return path;
}

export function triggerBlobDownload(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  URL.revokeObjectURL(url);
}

export const certificateApi = {
  async getMyCertificates(): Promise<CertificateResponse[]> {
    const res = await axiosInstance.get<CertificateResponse[]>(`${CERTIFICATES_BASE}/me`);
    return res.data;
  },

  async getMyCertificateForCourse(courseId: string): Promise<CertificateResponse> {
    const res = await axiosInstance.get<CertificateResponse>(
      `${ONLINE_COURSES_BASE}/${encodeURIComponent(courseId)}/certificate`,
    );
    return res.data;
  },

  async claimCertificate(courseId: string): Promise<CertificateResponse> {
    const res = await axiosInstance.post<CertificateResponse>(
      `${ONLINE_COURSES_BASE}/${encodeURIComponent(courseId)}/certificate`,
    );
    return res.data;
  },

  async downloadCertificatePdf(certificateCode: string): Promise<Blob> {
    const res = await axiosInstance.get<Blob>(
      `${CERTIFICATES_BASE}/${encodeURIComponent(certificateCode)}/download`,
      { responseType: "blob" },
    );
    return res.data;
  },

  async verifyCertificate(certificateCode: string): Promise<CertificateVerificationResponse> {
    const res = await publicAxios.get<CertificateVerificationResponse>(
      `${CERTIFICATES_BASE}/verify/${encodeURIComponent(certificateCode.trim())}`,
    );
    return res.data;
  },

  async getStudioCertificates(
    filters?: StudioCertificateFilters,
  ): Promise<CertificateResponse[]> {
    const params: Record<string, string> = {};
    if (filters?.courseId?.trim()) params.courseId = filters.courseId.trim();
    if (filters?.courseCode?.trim()) params.courseCode = filters.courseCode.trim();
    const res = await axiosInstance.get<CertificateResponse[]>(STUDIO_CERTIFICATES_BASE, {
      params: Object.keys(params).length > 0 ? params : undefined,
    });
    return res.data;
  },

  async revokeCertificate(
    certificateCode: string,
    reason: string,
  ): Promise<CertificateResponse> {
    const res = await axiosInstance.patch<CertificateResponse>(
      `${STUDIO_CERTIFICATES_BASE}/${encodeURIComponent(certificateCode)}/revoke`,
      { reason: reason.trim() },
    );
    return res.data;
  },
};
