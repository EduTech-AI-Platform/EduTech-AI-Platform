import type { CourseLevel } from "@/features/coursemanagement/types/online-course.types";

export type CertificateStatus = "ACTIVE" | "REVOKED";

export interface CertificateResponse {
  id: string;
  certificateCode: string;
  status: CertificateStatus;
  issuedAt: string | null;
  revokedAt: string | null;
  revokedReason: string | null;
  enrollmentId: string;
  courseId: string;
  courseCode: string;
  courseVersionNumber: number;
  courseSlug: string;
  courseTitle: string;
  courseCategory: string;
  courseLevel: CourseLevel;
  instructorName: string;
  instructorTitle: string;
  estimatedHours: number;
  learnerUserId: number;
  learnerName: string;
  learnerEmail: string;
  digitalSignature: string;
  signatureValid: boolean;
  verifyPath: string;
}

export interface CertificateVerificationResponse {
  valid: boolean;
  signatureValid: boolean;
  status: CertificateStatus;
  certificateCode: string;
  issuedAt: string | null;
  revokedAt: string | null;
  revokedReason: string | null;
  learnerName: string;
  courseTitle: string;
  courseCode: string;
  courseVersionNumber: number;
  courseCategory: string;
  courseLevel: CourseLevel;
  instructorName: string;
  estimatedHours: number;
}

export interface StudioCertificateFilters {
  courseId?: string;
  courseCode?: string;
}

export interface RevokeCertificatePayload {
  certificateCode: string;
  reason: string;
}
