import CertificateVerifyPage from "@/features/coursemanagement/pages/certificate/CertificateVerifyPage";
import MyCertificatesPage from "@/features/coursemanagement/pages/certificate/MyCertificatesPage";
import StudioCertificatesPage from "@/features/coursemanagement/pages/certificate/StudioCertificatesPage";
import type {
  CertificateResponse,
  CertificateVerificationResponse,
} from "@/features/coursemanagement/types/certificate.types";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";

const { mockCertApi, mockCourseApi, mockPermissions } = vi.hoisted(() => ({
  mockCertApi: {
    getMyCertificates: vi.fn(),
    getMyCertificateForCourse: vi.fn(),
    claimCertificate: vi.fn(),
    downloadCertificatePdf: vi.fn(),
    verifyCertificate: vi.fn(),
    getStudioCertificates: vi.fn(),
    revokeCertificate: vi.fn(),
  },
  mockCourseApi: {
    getStudioCourses: vi.fn(),
  },
  mockPermissions: {
    hasPermission: vi.fn((perm: string) => perm === "CERTIFICATE_REVOKE"),
  },
}));

vi.mock("@/features/coursemanagement/api/certificate.api", () => ({
  certificateApi: mockCertApi,
  buildPublicVerifyUrl: (code: string) => `http://localhost/certificates/verify/${code}`,
  triggerBlobDownload: vi.fn(),
}));

vi.mock("@/features/coursemanagement/api/online-course.api", () => ({
  onlineCourseApi: mockCourseApi,
}));

vi.mock("@/shared/hooks/usePermissions", () => ({
  usePermissions: () => ({
    user: { email: "admin@example.com", firstName: "Admin", lastName: "User" },
    activeRole: "ADMIN",
    hasPermission: mockPermissions.hasPermission,
  }),
}));

vi.mock("@/shared/components/layout/MainLayout", () => ({
  MainLayout: ({ children }: { children: React.ReactNode }) => (
    <div data-testid="main-layout">{children}</div>
  ),
}));

const activeCert: CertificateResponse = {
  id: "1",
  certificateCode: "FAMS-2026-VALID001",
  status: "ACTIVE",
  issuedAt: "2026-12-07T09:00:00",
  revokedAt: null,
  revokedReason: null,
  enrollmentId: "11",
  courseId: "101",
  courseCode: "spring-boot",
  courseVersionNumber: 1,
  courseSlug: "spring-boot",
  courseTitle: "Spring Boot Microservices",
  courseCategory: "Backend & Cloud",
  courseLevel: "INTERMEDIATE",
  instructorName: "Dr. Nguyen",
  instructorTitle: "Lead Architect",
  estimatedHours: 10,
  learnerUserId: 202,
  learnerName: "Alex Rivera",
  learnerEmail: "alex@example.com",
  digitalSignature: "abcdef1234567890abcdef1234567890",
  signatureValid: true,
  verifyPath: "/api/v1/certificates/verify/FAMS-2026-VALID001",
};

function renderPage(initialEntry: string) {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });

  return render(
    <QueryClientProvider client={queryClient}>
      <MemoryRouter initialEntries={[initialEntry]}>
        <Routes>
          <Route path="/certificates" element={<MyCertificatesPage />} />
          <Route path="/manage-certificates" element={<StudioCertificatesPage />} />
          <Route path="/certificates/verify" element={<CertificateVerifyPage />} />
          <Route path="/certificates/verify/:certificateCode" element={<CertificateVerifyPage />} />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

describe("Online Course Certificate UI Flows", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockPermissions.hasPermission.mockImplementation((perm: string) => perm === "CERTIFICATE_REVOKE");
    mockCourseApi.getStudioCourses.mockResolvedValue([]);
  });

  it("renders MyCertificatesPage with earned certificate and opens preview modal", async () => {
    mockCertApi.getMyCertificates.mockResolvedValueOnce([activeCert]);
    renderPage("/certificates");

    expect(await screen.findByText("Spring Boot Microservices")).toBeInTheDocument();
    expect(screen.getByText("FAMS-2026-VALID001")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: /Preview/i }));
    expect(await screen.findByText("Course Completion Certificate")).toBeInTheDocument();
    expect(screen.getByText("Alex Rivera")).toBeInTheDocument();
  });

  it("renders public CertificateVerifyPage for valid, revoked, and missing codes", async () => {
    const validRes: CertificateVerificationResponse = {
      valid: true,
      signatureValid: true,
      status: "ACTIVE",
      certificateCode: "FAMS-2026-VALID001",
      issuedAt: "2026-12-07T09:00:00",
      revokedAt: null,
      revokedReason: null,
      learnerName: "Alex Rivera",
      courseTitle: "Spring Boot Microservices",
      courseCode: "spring-boot",
      courseVersionNumber: 1,
      courseCategory: "Backend & Cloud",
      courseLevel: "INTERMEDIATE",
      instructorName: "Dr. Nguyen",
      estimatedHours: 10,
    };

    mockCertApi.verifyCertificate.mockResolvedValueOnce(validRes);
    const view1 = renderPage("/certificates/verify/FAMS-2026-VALID001");
    expect(await screen.findByText("Authentic & Verified Certificate")).toBeInTheDocument();
    expect(screen.getByText("Alex Rivera")).toBeInTheDocument();
    view1.unmount();

    mockCertApi.verifyCertificate.mockResolvedValueOnce({
      ...validRes,
      valid: false,
      status: "REVOKED",
      revokedAt: "2026-12-08T10:00:00",
      revokedReason: "Policy violation",
    });
    const view2 = renderPage("/certificates/verify/FAMS-2026-VALID001");
    expect(await screen.findByText("Certificate Revoked")).toBeInTheDocument();
    expect(screen.getByText("Policy violation")).toBeInTheDocument();
    view2.unmount();

    mockCertApi.verifyCertificate.mockRejectedValueOnce(new Error("404"));
    renderPage("/certificates/verify/DOES-NOT-EXIST");
    expect(await screen.findByText("Certificate Not Found")).toBeInTheDocument();
  });

  it("renders StudioCertificatesPage and allows revoking when CERTIFICATE_REVOKE permission is granted", async () => {
    mockCertApi.getStudioCertificates.mockResolvedValue([activeCert]);
    mockCertApi.revokeCertificate.mockResolvedValueOnce({
      ...activeCert,
      status: "REVOKED",
      revokedAt: "2026-12-08T10:00:00",
      revokedReason: "Audit failure",
    });

    renderPage("/manage-certificates");

    expect(await screen.findByText("FAMS-2026-VALID001")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: /Revoke FAMS-2026-VALID001/i }));

    const reasonInput = await screen.findByLabelText("Revocation Reason");
    fireEvent.change(reasonInput, { target: { value: "Audit failure" } });
    fireEvent.click(screen.getByRole("button", { name: "Confirm Revoke" }));

    await vi.waitFor(() => {
      expect(mockCertApi.revokeCertificate).toHaveBeenCalledWith(
        "FAMS-2026-VALID001",
        "Audit failure",
      );
    });
  });
});
