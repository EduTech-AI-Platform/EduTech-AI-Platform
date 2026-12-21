import { beforeEach, describe, expect, it, vi } from "vitest";

const { publicGetMock } = vi.hoisted(() => ({
  publicGetMock: vi.fn(),
}));

vi.mock("axios", () => ({
  default: {
    create: vi.fn(() => ({
      get: publicGetMock,
      interceptors: {
        response: {
          use: vi.fn(),
        },
      },
    })),
  },
}));

vi.mock("@/shared/api/axios", () => ({
  default: {
    get: vi.fn(),
    post: vi.fn(),
    patch: vi.fn(),
  },
}));

import axiosInstance from "@/shared/api/axios";
import { buildPublicVerifyUrl, certificateApi } from "@/features/coursemanagement/api/certificate.api";
import type {
  CertificateResponse,
  CertificateVerificationResponse,
} from "@/features/coursemanagement/types/certificate.types";

const sampleCert: CertificateResponse = {
  id: "1",
  certificateCode: "FAMS-2026-ABCD1234",
  status: "ACTIVE",
  issuedAt: "2026-12-07T09:00:00",
  revokedAt: null,
  revokedReason: null,
  enrollmentId: "10",
  courseId: "20",
  courseCode: "spring-boot-microservices",
  courseVersionNumber: 1,
  courseSlug: "spring-boot-microservices",
  courseTitle: "Spring Boot Microservices",
  courseCategory: "Backend & Cloud",
  courseLevel: "INTERMEDIATE",
  instructorName: "Lead Instructor",
  instructorTitle: "Principal Architect",
  estimatedHours: 8,
  learnerUserId: 202,
  learnerName: "Alex Rivera",
  learnerEmail: "alex@example.com",
  digitalSignature: "a1b2c3d4e5f60718293a4b5c6d7e8f90",
  signatureValid: true,
  verifyPath: "/api/v1/certificates/verify/FAMS-2026-ABCD1234",
};

const sampleVerify: CertificateVerificationResponse = {
  valid: true,
  signatureValid: true,
  status: "ACTIVE",
  certificateCode: sampleCert.certificateCode,
  issuedAt: sampleCert.issuedAt,
  revokedAt: null,
  revokedReason: null,
  learnerName: sampleCert.learnerName,
  courseTitle: sampleCert.courseTitle,
  courseCode: sampleCert.courseCode,
  courseVersionNumber: 1,
  courseCategory: sampleCert.courseCategory,
  courseLevel: sampleCert.courseLevel,
  instructorName: sampleCert.instructorName,
  estimatedHours: 8,
};

describe("certificateApi", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("fetches learner certificates via GET /v1/certificates/me", async () => {
    vi.mocked(axiosInstance.get).mockResolvedValueOnce({ data: [sampleCert] });
    const res = await certificateApi.getMyCertificates();
    expect(axiosInstance.get).toHaveBeenCalledWith("/v1/certificates/me");
    expect(res).toHaveLength(1);
    expect(res[0].certificateCode).toBe("FAMS-2026-ABCD1234");
  });

  it("claims a certificate via POST /v1/online-courses/{courseId}/certificate", async () => {
    vi.mocked(axiosInstance.post).mockResolvedValueOnce({ data: sampleCert });
    const res = await certificateApi.claimCertificate("20");
    expect(axiosInstance.post).toHaveBeenCalledWith("/v1/online-courses/20/certificate");
    expect(res.courseVersionNumber).toBe(1);
  });

  it("downloads certificate PDF as blob via GET /v1/certificates/{code}/download", async () => {
    const fakeBlob = new Blob(["%PDF-1.7"], { type: "application/pdf" });
    vi.mocked(axiosInstance.get).mockResolvedValueOnce({ data: fakeBlob });
    const blob = await certificateApi.downloadCertificatePdf("FAMS-2026-ABCD1234");
    expect(axiosInstance.get).toHaveBeenCalledWith(
      "/v1/certificates/FAMS-2026-ABCD1234/download",
      { responseType: "blob" },
    );
    expect(blob).toBe(fakeBlob);
  });

  it("verifies certificate publicly without using authenticated axiosInstance", async () => {
    publicGetMock.mockResolvedValueOnce({ data: sampleVerify });
    const res = await certificateApi.verifyCertificate(" FAMS-2026-ABCD1234 ");
    expect(publicGetMock).toHaveBeenCalledWith("/v1/certificates/verify/FAMS-2026-ABCD1234");
    expect(axiosInstance.get).not.toHaveBeenCalled();
    expect(res.valid).toBe(true);
  });

  it("lists studio certificates with optional filters and revokes with reason", async () => {
    vi.mocked(axiosInstance.get).mockResolvedValueOnce({ data: [sampleCert] });
    await certificateApi.getStudioCertificates({ courseCode: "spring-boot-microservices" });
    expect(axiosInstance.get).toHaveBeenCalledWith("/v1/studio/certificates", {
      params: { courseCode: "spring-boot-microservices" },
    });

    const revoked = { ...sampleCert, status: "REVOKED" as const, revokedReason: "Plagiarism" };
    vi.mocked(axiosInstance.patch).mockResolvedValueOnce({ data: revoked });
    const res = await certificateApi.revokeCertificate("FAMS-2026-ABCD1234", "  Plagiarism  ");
    expect(axiosInstance.patch).toHaveBeenCalledWith(
      "/v1/studio/certificates/FAMS-2026-ABCD1234/revoke",
      { reason: "Plagiarism" },
    );
    expect(res.status).toBe("REVOKED");
  });

  it("builds dynamic public verify URL using current origin", () => {
    const url = buildPublicVerifyUrl("FAMS-2026-ABCD1234");
    expect(url).toContain("/certificates/verify/FAMS-2026-ABCD1234");
  });
});
