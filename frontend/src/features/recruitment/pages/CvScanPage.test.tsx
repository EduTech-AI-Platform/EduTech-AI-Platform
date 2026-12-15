import type { ReactNode } from "react";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, expect, it, vi } from "vitest";
import axios from "@/shared/api/axios";
import CvScanPage from "./CvScanPage";

vi.mock("@/shared/components/layout/MainLayout", () => ({
  MainLayout: ({ children }: { children: ReactNode }) => <main>{children}</main>,
}));

vi.mock("@/shared/api/axios", () => ({
  default: { post: vi.fn(), get: vi.fn(), patch: vi.fn() },
}));

vi.mock("@/shared/hooks/useCurrentAccess", () => ({
  useCurrentAccess: () => ({
    data: {
      permissionCodes: ["CV_SCAN_READ", "CV_SCAN_CREATE"],
      permissionScopes: {
        CV_SCAN_READ: { departmentIds: [7], global: false },
        CV_SCAN_CREATE: { departmentIds: [7, 9], global: false },
      },
      roleAssignments: [{ departmentId: 7, departmentName: "Kỹ thuật" }],
    },
  }),
}));

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  vi.clearAllMocks();
});

it("reassesses against a revised threshold without uploading either file again", async () => {
  const evidence = { id: "e-jd", page: 1, quote: "Tối thiểu 24 tháng Java" };
  const criterion = { id: "criterion-1", priority: "REQUIRED", description: "Kinh nghiệm Java",
    evidence, value: 24, unit: "MONTHS", operator: "GTE" };
  const jd = {
    id: "jd", kind: "JD", sourceId: "source-jd", ocrRequiredPages: [],
    payload: { criteria: [criterion] }, evidence: [evidence],
  };
  vi.mocked(axios.post)
    .mockResolvedValueOnce({ data: {
      id: "cv", kind: "CV", sourceId: "source-cv", ocrRequiredPages: [], payload: {}, evidence: [],
    } })
    .mockResolvedValueOnce({ data: jd })
    .mockResolvedValueOnce({ data: {
      semanticPending: true,
      results: [{ criterionId: "criterion-1", status: "NOT_MET", reason: "Thiếu thời lượng",
        evidenceIds: [], observedMonths: 23 }],
    } });
  vi.mocked(axios.patch).mockResolvedValueOnce({ data: {
    ...jd, id: "jd-revised", payload: { criteria: [{ ...criterion, value: 36 }] },
  } });
  render(<MemoryRouter><CvScanPage /></MemoryRouter>);
  fireEvent.change(screen.getByLabelText("Hồ sơ ứng viên (PDF)"), {
    target: { files: [new File(["cv"], "cv.pdf", { type: "application/pdf" })] },
  });
  fireEvent.change(screen.getByLabelText("Mô tả công việc (PDF)"), {
    target: { files: [new File(["jd"], "jd.pdf", { type: "application/pdf" })] },
  });
  fireEvent.submit(screen.getByRole("button", { name: "Trích xuất CV và JD" }).closest("form")!);
  fireEvent.click(await screen.findByRole("button", { name: "Sửa ngưỡng" }));
  fireEvent.change(screen.getByLabelText("Ngưỡng tiêu chí mới"), { target: { value: "36" } });
  fireEvent.click(screen.getByRole("button", { name: "Lưu ngưỡng" }));
  await screen.findByText(/Ngưỡng đang dùng.*36 tháng/);
  expect(axios.patch).toHaveBeenCalledWith("/v1/cv-batches/documents/jd/criteria/criterion-1",
    { departmentId: 7, value: 36 });

  fireEvent.click(screen.getByRole("button", { name: "Đối chiếu tiêu chí" }));
  expect(await screen.findByText("23 tháng có dẫn chứng")).toBeDefined();
  expect(screen.getByText("Chưa đạt ngưỡng")).toBeDefined();
  expect(screen.getByText(/Đã có kết quả định lượng/)).toBeDefined();
  expect(axios.post).toHaveBeenCalledTimes(3);
  expect(axios.post).toHaveBeenLastCalledWith("/v1/cv-batches/assessment",
    { departmentId: 7, cvId: "cv", jdId: "jd-revised" });
});

it("uploads both PDFs and opens the original page of the clicked JD evidence", async () => {
  vi.mocked(axios.post)
    .mockResolvedValueOnce({ data: {
      id: "cv", kind: "CV", sourceId: "source-cv", ocrRequiredPages: [], payload: {},
      evidence: [{ id: "e-cv", page: 2, quote: "Tối ưu API" }],
    } })
    .mockResolvedValueOnce({ data: {
      id: "jd", kind: "JD", sourceId: "source-jd", ocrRequiredPages: [], payload: {},
      evidence: [{ id: "e-jd", page: 3, quote: "Tối thiểu 24 tháng Java" }],
    } });
  vi.mocked(axios.get).mockResolvedValue({ data: new Blob(["pdf"], { type: "application/pdf" }) });
  const createObjectURL = vi.fn(() => "blob:source-jd-page-3");
  const revokeObjectURL = vi.fn();
  vi.stubGlobal("URL", class extends URL {
    static createObjectURL = createObjectURL;
    static revokeObjectURL = revokeObjectURL;
  });

  render(<MemoryRouter><CvScanPage /></MemoryRouter>);
  expect(screen.queryByLabelText("Phòng ban")).toBeNull();
  fireEvent.change(screen.getByLabelText("Hồ sơ ứng viên (PDF)"), {
    target: { files: [new File(["cv"], "cv.pdf", { type: "application/pdf" })] },
  });
  fireEvent.change(screen.getByLabelText("Mô tả công việc (PDF)"), {
    target: { files: [new File(["jd"], "jd.pdf", { type: "application/pdf" })] },
  });
  const form = screen.getByRole("button", { name: "Trích xuất CV và JD" }).closest("form");
  expect(form).not.toBeNull();
  fireEvent.submit(form!);

  fireEvent.click(await screen.findByRole("button", { name: "Trang 3 · Tối thiểu 24 tháng Java" }));
  expect(axios.post).toHaveBeenCalledTimes(2);
  const body = vi.mocked(axios.post).mock.calls[1][1] as FormData;
  expect(body.get("departmentId")).toBe("7");
  expect(body.get("kind")).toBe("JD");
  expect(axios.get).toHaveBeenCalledWith("/v1/cv-batches/documents/source-jd/pages/3",
    expect.objectContaining({ params: { departmentId: 7 }, responseType: "blob" }));

  const frame = await screen.findByTitle("PDF trang 3");
  expect(frame.getAttribute("src")).toBe("blob:source-jd-page-3");
  fireEvent.click(screen.getByRole("button", { name: "Close" }));
  expect(revokeObjectURL).toHaveBeenCalledWith("blob:source-jd-page-3");
});
