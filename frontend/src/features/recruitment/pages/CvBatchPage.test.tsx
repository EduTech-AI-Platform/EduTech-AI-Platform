import type { ReactNode } from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { Link, MemoryRouter, useLocation } from "react-router-dom";
import { afterEach, expect, it, vi } from "vitest";
import axios from "@/shared/api/axios";
import type { CvBatch } from "../api/cv-scan.api";
import CvBatchPage from "./CvBatchPage";

const accessScope = vi.hoisted(() => ({ global: false }));

vi.mock("@/shared/components/layout/MainLayout", () => ({
  MainLayout: ({ children }: { children: ReactNode }) => <main>{children}</main>,
}));

vi.mock("@/shared/api/axios", () => ({
  default: { get: vi.fn(), post: vi.fn() },
}));
vi.mock("@/shared/hooks/useCurrentAccess", () => ({
  useCurrentAccess: () => ({
    data: {
      permissionCodes: ["CV_SCAN_READ", "CV_SCAN_CREATE"],
      permissionScopes: {
        CV_SCAN_READ: { departmentIds: [7], global: accessScope.global },
        CV_SCAN_CREATE: { departmentIds: [7], global: accessScope.global },
      },
      roleAssignments: [{ departmentId: 7, departmentName: "Kỹ thuật" }],
    },
  }),
}));

afterEach(() => {
  accessScope.global = false;
  cleanup();
  vi.unstubAllGlobals();
  vi.resetAllMocks();
});

it("creates a global batch without a department field or URL parameter", async () => {
  accessScope.global = true;
  vi.mocked(axios.post).mockResolvedValueOnce({ data: draft }).mockResolvedValue({ data: staged });
  vi.mocked(axios.get).mockResolvedValue({ data: staged });
  openRoute("/cv-scan");
  expect(screen.queryByLabelText("Phòng ban")).toBeNull();
  const file = new File(["pdf"], "test.pdf", { type: "application/pdf" });
  fireEvent.change(screen.getByLabelText("Mô tả công việc (PDF)"), { target: { files: [file] } });
  fireEvent.change(screen.getByLabelText("Hồ sơ ứng viên (PDF, tối đa 100)"), { target: { files: [file] } });
  fireEvent.click(screen.getByRole("button", { name: "Tải file vào lô" }));
  await waitFor(() => expect(vi.mocked(axios.post).mock.calls).toHaveLength(3));
  const calls = vi.mocked(axios.post).mock.calls;
  expect(JSON.stringify(calls[0][1])).toBe("{}");
  expect((calls[1][1] as FormData).has("departmentId")).toBe(false);
  await waitFor(() => expect(screen.getByLabelText("Đường dẫn phiên chạy").textContent).toBe("?batch=batch-123"));
});

function Location() {
  return <>
    <output aria-label="Đường dẫn phiên chạy">{useLocation().search}</output>
    <Link to="/cv-scan?batch=batch-new&departmentId=7">Chuyển sang lô mới</Link>
  </>;
}

function openRoute(path: string) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(<QueryClientProvider client={client}>
    <MemoryRouter initialEntries={[path]}><CvBatchPage /><Location /></MemoryRouter>
  </QueryClientProvider>);
}

const draft: CvBatch = {
  id: "batch-123", status: "DRAFT", jd: null, items: [], counts: { total: 0, completed: 0, failed: 0 },
};
const staged: CvBatch = {
  ...draft, jd: { status: "QUEUED", sourceId: "jd-source" },
  items: [
    { id: "first", filename: "a.pdf", status: "QUEUED", sourceId: "source-a" },
    { id: "second", filename: "b.pdf", status: "QUEUED", sourceId: "source-b" },
  ],
  counts: { total: 2, completed: 0, failed: 0 },
};
const running: CvBatch = { ...staged, status: "RUNNING" };
const done: CvBatch = {
  ...staged, status: "COMPLETED", jd: { ...staged.jd!, status: "COMPLETED", extractionId: "jd-extraction" },
  items: staged.items.map(item => ({ ...item, status: "COMPLETED" })),
  counts: { ...staged.counts, completed: 2, reused: 1 },
};

it.each(["one selection", "multiple selections", "a folder picker", "a dropped folder"])("uploads one JD and multiple CVs from %s", async selectionMode => {
  vi.mocked(axios.post)
    .mockResolvedValueOnce({ data: draft })
    .mockResolvedValueOnce({ data: { ...draft, jd: staged.jd } })
    .mockResolvedValueOnce({ data: { ...staged, items: staged.items.slice(0, 1) } })
    .mockResolvedValueOnce({ data: staged })
    .mockResolvedValueOnce({ data: running });
  vi.mocked(axios.get).mockResolvedValueOnce({ data: staged }).mockResolvedValue({ data: running });
  openRoute("/cv-scan");

  fireEvent.change(screen.getByLabelText("Mô tả công việc (PDF)"), {
    target: { files: [new File(["jd"], "jd.pdf", { type: "application/pdf" })] },
  });
  const picker = screen.getByLabelText("Hồ sơ ứng viên (PDF, tối đa 100)");
  expect(picker).toHaveAttribute("multiple");
  const first = new File(["a"], "a.pdf", { type: "application/pdf" });
  const second = new File(["b"], "b.pdf", { type: "application/pdf" });
  if (selectionMode === "multiple selections") {
    fireEvent.change(picker, { target: { files: [first] } });
    expect(screen.getByRole("button", { name: "Thêm CV PDF" })).toBeEnabled();
    fireEvent.change(picker, { target: { files: [second] } });
  } else if (selectionMode === "a folder picker") {
    const directory = screen.getByLabelText("Thư mục CV PDF");
    expect(directory).toHaveAttribute("webkitdirectory");
    fireEvent.change(directory, { target: { files: [first, second, new File(["notes"], "notes.txt")] } });
  } else if (selectionMode === "a dropped folder") {
    const fileEntries = [first, second].map(file => ({
      name: file.name, isFile: true, isDirectory: false, file: (resolve: (file: File) => void) => resolve(file),
    }));
    const readEntries = vi.fn()
      .mockImplementationOnce(resolve => resolve(fileEntries))
      .mockImplementationOnce(resolve => resolve([]));
    fireEvent.drop(picker, { dataTransfer: { files: [new File([], "CV")], items: [{
      kind: "file",
      getAsFile: () => new File([], "CV"),
      webkitGetAsEntry: () => ({ isDirectory: true, createReader: () => ({ readEntries }) }),
    }] } });
  } else {
    fireEvent.change(picker, { target: { files: [first, second] } });
  }
  const selected = await screen.findByRole("list", { name: "Tệp đã chọn cho Hồ sơ ứng viên (PDF, tối đa 100)" });
  expect(within(selected).getAllByRole("listitem")).toHaveLength(2);
  fireEvent.click(screen.getByRole("button", { name: "Tải file vào lô" }));
  const uploaded = await screen.findByRole("region", { name: "Tài liệu trong lô" });
  await within(uploaded).findByText("b.pdf");
  expect(screen.getByLabelText("Đường dẫn phiên chạy").textContent).toBe("?batch=batch-123&departmentId=7");
  const calls = vi.mocked(axios.post).mock.calls;
  expect(calls[0]).toEqual(["/v1/cv-batches", { departmentId: 7 }]);
  expect(calls.slice(1, 4).map(([path, body]) => [path, (body as FormData).get("file")]))
    .toEqual([
      ["/v1/cv-batches/batch-123/jd", expect.objectContaining({ name: "jd.pdf" })],
      ["/v1/cv-batches/batch-123/items", expect.objectContaining({ name: "a.pdf" })],
      ["/v1/cv-batches/batch-123/items", expect.objectContaining({ name: "b.pdf" })],
    ]);
  for (const [, , config] of calls.slice(1, 4)) {
    expect(config?.headers?.["Content-Type"]).toBe("multipart/form-data");
  }
  await waitFor(() => {
    expect((screen.getByRole("button", { name: "Xác nhận và chạy lô" }) as HTMLButtonElement).disabled).toBe(false);
  });
  fireEvent.click(screen.getByRole("button", { name: "Xác nhận và chạy lô" }));
  await waitFor(() => expect(axios.post).toHaveBeenLastCalledWith("/v1/cv-batches/batch-123/confirm", { departmentId: 7 }));
});

it("guides a draft with uploaded CVs through adding the JD and explicitly starting", async () => {
  vi.mocked(axios.get).mockResolvedValueOnce({ data: { ...staged, jd: null } }).mockResolvedValue({ data: staged });
  vi.mocked(axios.post).mockResolvedValueOnce({ data: staged }).mockResolvedValueOnce({ data: running });
  openRoute("/cv-scan?batch=batch-123&departmentId=7");

  expect(await screen.findByText("Còn thiếu JD. Chọn JD PDF rồi tải vào lô.")).toBeInTheDocument();
  const uploaded = screen.getByRole("region", { name: "Tài liệu trong lô" });
  expect(within(uploaded).getByRole("status")).toHaveTextContent("Chưa bắt đầu phân tích · Đã tải 2 CV");
  expect(within(uploaded).getAllByText("Đã tải lên")).toHaveLength(2);
  expect(screen.queryByRole("progressbar")).not.toBeInTheDocument();
  expect(screen.queryByRole("button", { name: "Xác nhận và chạy lô" })).not.toBeInTheDocument();

  fireEvent.change(screen.getByLabelText("Mô tả công việc (PDF)"), {
    target: { files: [new File(["jd"], "jd.pdf", { type: "application/pdf" })] },
  });
  expect(screen.getByText("Bấm Tải file vào lô để lưu các tệp đã chọn.")).toBeInTheDocument();
  fireEvent.click(screen.getByRole("button", { name: "Tải file vào lô" }));
  const confirm = await screen.findByRole("button", { name: "Xác nhận và chạy lô" });
  expect(axios.post).toHaveBeenCalledTimes(1);
  expect(confirm).toBeEnabled();

  fireEvent.change(screen.getByLabelText("Hồ sơ ứng viên (PDF, tối đa 100)"), {
    target: { files: [new File(["cv"], "extra.pdf", { type: "application/pdf" })] },
  });
  expect(screen.queryByRole("button", { name: "Xác nhận và chạy lô" })).not.toBeInTheDocument();
  expect(screen.getByRole("button", { name: "Tải file vào lô" })).toBeEnabled();
  fireEvent.click(screen.getByRole("button", { name: "Bỏ chọn extra.pdf" }));
  fireEvent.click(screen.getByRole("button", { name: "Xác nhận và chạy lô" }));

  await waitFor(() => expect(axios.post).toHaveBeenLastCalledWith("/v1/cv-batches/batch-123/confirm", { departmentId: 7 }));
  expect(await screen.findByRole("region", { name: "Tiến độ lô" })).toBeInTheDocument();
});

it("shows selected PDFs, rejects invalid files and allows removing the selection", () => {
  openRoute("/cv-scan");
  const picker = screen.getByLabelText("Hồ sơ ứng viên (PDF, tối đa 100)");
  const submit = screen.getByRole("button", { name: "Tải file vào lô" });

  fireEvent.change(picker, { target: { files: [new File(["invalid"], "cv.txt")] } });
  expect(screen.getByRole("alert")).toHaveTextContent("cv.txt");
  expect(submit).toBeDisabled();

  fireEvent.change(picker, { target: { files: [new File(["pdf"], "cv.pdf")] } });
  expect(screen.queryByRole("alert")).toBeNull();
  expect(screen.getByText("cv.pdf")).toBeInTheDocument();
  expect(submit).toBeEnabled();

  fireEvent.click(screen.getByRole("button", { name: "Bỏ chọn cv.pdf" }));
  expect(screen.queryByText("cv.pdf")).toBeNull();
  expect(submit).toBeDisabled();
  expect(axios.post).not.toHaveBeenCalled();
});

it("after reload restores the running batch by URL and polls to completion without new uploads", async () => {
  vi.mocked(axios.get).mockResolvedValueOnce({ data: running }).mockResolvedValue({ data: done });
  openRoute("/cv-scan?batch=batch-123&departmentId=7");
  expect(await screen.findByText(/Đang xử lý · Hoàn tất 0\/2/)).toBeDefined();
  expect(screen.getByText("a.pdf")).toBeDefined();
  expect(await screen.findByText(/Hoàn tất · Hoàn tất 2\/2/, {}, { timeout: 4_000 })).toBeDefined();
  expect(screen.getByText("Dùng lại dữ liệu trích xuất: 1")).toBeDefined();
  expect(axios.get).toHaveBeenCalledWith("/v1/cv-batches/batch-123", { params: { departmentId: 7 }, signal: expect.any(AbortSignal) });
  expect(axios.get).toHaveBeenCalledTimes(2);
  expect(axios.post).not.toHaveBeenCalled();
});

it("cancels the old progress request when navigating to another batch", async () => {
  let finishOld!: (response: { data: CvBatch }) => void;
  const old = new Promise<{ data: CvBatch }>(resolve => { finishOld = resolve; });
  vi.mocked(axios.get).mockReturnValueOnce(old).mockResolvedValueOnce({ data: {
    ...done, id: "batch-new", items: [{ ...done.items[0], filename: "lô-mới.pdf" }],
    counts: { total: 1, completed: 1, failed: 0 },
  } });
  openRoute("/cv-scan?batch=batch-123&departmentId=7");
  await waitFor(() => expect(axios.get).toHaveBeenCalledTimes(1));
  const signal = vi.mocked(axios.get).mock.calls[0][1]?.signal;
  fireEvent.click(screen.getByRole("link", { name: "Chuyển sang lô mới" }));
  await screen.findByText("lô-mới.pdf");
  expect(signal?.aborted).toBe(true);
  await act(async () => { finishOld({ data: running }); });
  expect(screen.queryByText("a.pdf")).toBeNull();
  expect(screen.getByText("lô-mới.pdf")).toBeDefined();
});

it("shows that items are waiting for a failed JD and retries only the JD", async () => {
  const failed: CvBatch = {
    ...staged, status: "COMPLETED_WITH_ERRORS", jd: { ...staged.jd!, status: "FAILED", errorCode: "MODEL_CONFIGURATION" },
    items: staged.items.map(item => ({ ...item, status: "WAITING_JD" })),
  };
  vi.mocked(axios.get).mockResolvedValueOnce({ data: failed }).mockResolvedValue({ data: running });
  vi.mocked(axios.post).mockResolvedValue({ data: running });
  openRoute("/cv-scan?batch=batch-123&departmentId=7");
  expect(await screen.findAllByText("Đang chờ xử lý JD")).toHaveLength(2);
  fireEvent.click(screen.getByRole("button", { name: "Thử lại JD" }));
  await waitFor(() => expect(axios.post).toHaveBeenCalledWith("/v1/cv-batches/batch-123/jd/retry", { departmentId: 7 }));
  expect(axios.post).toHaveBeenCalledTimes(1);
});

it("shows the JD match next to the completion badge without opening CV details", async () => {
  const examples = [
    { filename: "strong.pdf", required: "SUPPORTED", preferred: "SUPPORTED", label: "Khớp tốt" },
    { filename: "matched.pdf", required: "SUPPORTED", preferred: "NOT_MET", label: "Khớp JD" },
    { filename: "unmatched.pdf", required: "NOT_MET", preferred: "SUPPORTED", label: "Chưa khớp JD" },
    { filename: "review.pdf", required: "INSUFFICIENT_EVIDENCE", preferred: "SUPPORTED", label: "Cần xem thêm" },
    { filename: "pending.pdf", required: "SUPPORTED", preferred: "SUPPORTED", semanticPending: true },
  ];
  const result: CvBatch = {
    ...done,
    items: examples.map(({ filename, required, preferred, semanticPending }) => ({
      id: filename, filename, status: "COMPLETED", extractionId: filename,
      assessment: {
        semanticPending,
        results: [["required", required], ["preferred", preferred]].map(([criterionId, status]) => ({
          criterionId, status, evidenceIds: [], reason: "",
        })),
      },
    })),
    counts: { total: examples.length, completed: examples.length, failed: 0 },
  };
  vi.mocked(axios.get)
    .mockResolvedValueOnce({ data: result })
    .mockResolvedValueOnce({ data: {
      payload: { criteria: [
        { id: "required", priority: "REQUIRED" },
        { id: "preferred", priority: "PREFERRED" },
      ] },
    } });
  openRoute("/cv-scan?batch=batch-123&departmentId=7");

  await screen.findByText("Khớp tốt");
  for (const { filename, label } of examples) {
    const row = within(screen.getByText(filename).closest("li")!);
    expect(row.getByText("Hoàn tất")).toHaveClass("bg-blue-100");
    expect(row.getByRole("button", { name: `Xem kết quả ${filename}` })).toHaveAttribute("aria-expanded", "false");
    if (label) expect(row.getByText(label)).toBeInTheDocument();
    else expect(row.queryByText(/Khớp|Cần xem thêm/i)).toBeNull();
  }
  expect(axios.get).toHaveBeenCalledTimes(2);
});

it("opens original PDF evidence for a completed batch item", async () => {
  const result = {
    ...done,
    items: [{
      ...done.items[0], extractionId: "cv-extraction", assessment: { results: [{
        criterionId: "criterion-1", status: "SUPPORTED", reason: "Đạt ngưỡng",
        evidenceIds: ["e-1"], observedMonths: 24,
      }] },
    }],
  };
  vi.mocked(axios.get)
    .mockResolvedValueOnce({ data: result })
    .mockResolvedValueOnce({ data: {
      sourceId: "jd-source", evidence: [],
      payload: { criteria: [{ id: "criterion-1", description: "Kinh nghiệm Java", priority: "REQUIRED" }] },
    } })
    .mockResolvedValueOnce({ data: {
      sourceId: "source-a", payload: {}, evidence: [{ id: "e-1", page: 2, quote: "24 tháng Java" }],
    } })
    .mockResolvedValueOnce({ data: new Blob(["pdf"], { type: "application/pdf" }) });
  vi.stubGlobal("URL", class extends URL {
    static createObjectURL = vi.fn(() => "blob:batch-evidence");
    static revokeObjectURL = vi.fn();
  });
  openRoute("/cv-scan?batch=batch-123&departmentId=7");
  fireEvent.click(await screen.findByRole("button", { name: "Xem kết quả a.pdf" }));
  await screen.findByText("Kinh nghiệm Java");
  expect(screen.getByText("24 tháng có dẫn chứng")).toBeDefined();
  fireEvent.click(await screen.findByRole("button", { name: "Trang 2 · 24 tháng Java" }));
  expect((await screen.findByTitle("PDF trang 2")).getAttribute("src")).toBe("blob:batch-evidence");
  expect(axios.get).toHaveBeenLastCalledWith("/v1/cv-batches/documents/source-a/pages/2",
    { responseType: "blob", params: { departmentId: 7 }, signal: expect.any(AbortSignal) });
});
