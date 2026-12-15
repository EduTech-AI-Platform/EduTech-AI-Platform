import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { MemoryRouter } from "react-router-dom";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import type { ReactNode } from "react";
import InterviewScheduleCreatePage from "./InterviewScheduleCreatePage";
import { enrollmentApi } from "@/features/coursemanagement/api/enrollment.api";
import { trainingClassApi } from "@/features/coursemanagement/api/training-class.api";
import { interviewTemplateApi } from "@/features/testmanagement/api/interview-template.api";
import { interviewApi } from "@/features/testmanagement/api/interview.api";

vi.mock("@/shared/components/layout/MainLayout", () => ({ MainLayout: ({ children }: { children: ReactNode }) => <>{children}</> }));
vi.mock("@/features/testmanagement/hooks/useAssessmentDepartments", () => ({ useAssessmentDepartments: () => ({ tenantOptions: [{ id: 10, name: "Engineering" }] }) }));
vi.mock("@/features/coursemanagement/api/enrollment.api", () => ({ enrollmentApi: { getRoster: vi.fn() } }));
vi.mock("@/features/coursemanagement/api/training-class.api", () => ({ trainingClassApi: { getPage: vi.fn(), getById: vi.fn() } }));
vi.mock("@/features/testmanagement/api/interview-template.api", () => ({ interviewTemplateApi: { list: vi.fn(), get: vi.fn() } }));
vi.mock("@/features/testmanagement/api/interview.api", () => ({ interviewApi: { createBatch: vi.fn() } }));

function renderPage() { render(<QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}><MemoryRouter><InterviewScheduleCreatePage /></MemoryRouter></QueryClientProvider>); }
function add(name: string, email: string) { fireEvent.change(screen.getByLabelText("Tên"), { target: { value: name } }); fireEvent.change(screen.getByLabelText("Email"), { target: { value: email } }); fireEvent.click(screen.getByRole("button", { name: /Thêm thành viên/ })); }
function future() { const d = new Date(Date.now() + 86400000); return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 16); }

beforeEach(() => {
  vi.mocked(trainingClassApi.getPage).mockResolvedValue({ content: [{ id: 5, code: "C1", name: "Java" }], totalPages: 1 } as never);
  vi.mocked(trainingClassApi.getById).mockResolvedValue({ id: 5, departmentId: 10 } as never);
  vi.mocked(interviewTemplateApi.list).mockResolvedValue({ content: [{ id: "t1", name: "Mẫu", archived: false }], totalPages: 1 } as never);
  vi.mocked(interviewTemplateApi.get).mockResolvedValue({ id: "t1", durationMinutes: 30, questions: [{ question: "Câu mẫu?", required: true }] } as never);
});
afterEach(() => { cleanup(); vi.clearAllMocks(); });

it("loads every roster page, keeps manual guests and submits exact template reference with departmentId", async () => {
  vi.mocked(enrollmentApi.getRoster).mockImplementation(async ({ page }) => ({ content: page === 0 ? [{ traineeId: 42, fullName: "An", personalEmail: "an@example.com" }] : [{ traineeId: 43, fullName: "Binh", personalEmail: "binh@example.com" }], totalPages: 2 } as never));
  vi.mocked(interviewApi.createBatch).mockImplementation(async candidates => ({ results: candidates.map(c => ({ userId: c.userId ?? null, participantId: c.participantId ?? null, status: "CREATED", message: null })) }));
  renderPage();
  fireEvent.change(screen.getByLabelText("Đơn vị"), { target: { value: "10" } });
  await screen.findByRole("option", { name: /C1/ });
  fireEvent.change(screen.getByLabelText("Lớp học"), { target: { value: "5" } });
  expect(await screen.findByText(/Binh ·/)).toBeInTheDocument();
  add("Guest", "guest@example.com");
  fireEvent.click(screen.getByRole("button", { name: "Lưu & tiếp" }));
  fireEvent.change(await screen.findByLabelText("Mẫu phỏng vấn"), { target: { value: "t1" } });
  expect(await screen.findByText(/Câu mẫu\?/)).toBeInTheDocument();
  fireEvent.change(screen.getByLabelText("Bắt đầu"), { target: { value: future() } });
  fireEvent.click(screen.getByRole("button", { name: "Tạo lịch" }));
  await waitFor(() => expect(interviewApi.createBatch).toHaveBeenCalledOnce());
  const sent = vi.mocked(interviewApi.createBatch).mock.calls[0][0];
  expect(sent).toHaveLength(3);
  expect(sent).toEqual(expect.arrayContaining([expect.objectContaining({ departmentId: 10, userId: 42, templateId: "t1" }), expect.objectContaining({ departmentId: 10, userId: 43 }), expect.objectContaining({ candidateName: "Guest", candidateEmail: "guest@example.com", participantId: expect.any(String) })]));
  expect(sent[0]).not.toHaveProperty("tenantId");
  expect(await screen.findByText("Guest: CREATED")).toBeInTheDocument();
});

it("blocks missing roster emails and reports roster errors", async () => {
  vi.mocked(enrollmentApi.getRoster).mockResolvedValue({ content: [{ traineeId: 42, fullName: "An", personalEmail: null }], totalPages: 1 } as never);
  renderPage(); fireEvent.change(screen.getByLabelText("Đơn vị"), { target: { value: "10" } });
  await screen.findByRole("option", { name: /C1/ }); fireEvent.change(screen.getByLabelText("Lớp học"), { target: { value: "5" } });
  await screen.findByText(/Thiếu email/); fireEvent.click(screen.getByRole("button", { name: "Lưu & tiếp" }));
  expect(screen.getByRole("alert")).toHaveTextContent("email hợp lệ");
  expect(interviewApi.createBatch).not.toHaveBeenCalled();
});

it("supports guest entry and retains values when going back", async () => {
  renderPage(); fireEvent.change(screen.getByLabelText("Đơn vị"), { target: { value: "10" } });
  fireEvent.change(screen.getByLabelText("Loại ứng viên"), { target: { value: "guest" } });
  add("Lan", "lan@example.com"); add("Lan khác", "LAN@example.com");
  expect(screen.getByRole("alert")).toHaveTextContent("Email đã có");
  fireEvent.click(screen.getByRole("button", { name: "Lưu & tiếp" }));
  fireEvent.click(screen.getByRole("button", { name: "Bước trước" }));
  expect(screen.getByText(/Lan · lan@example.com/)).toBeInTheDocument();
});

it("rejects a class from a different department", async () => {
  vi.mocked(trainingClassApi.getById).mockResolvedValue({ id: 5, departmentId: 11 } as never);
  vi.mocked(enrollmentApi.getRoster).mockResolvedValue({ content: [{ traineeId: 42, fullName: "An", personalEmail: "an@example.com" }], totalPages: 1 } as never);
  renderPage(); fireEvent.change(screen.getByLabelText("Đơn vị"), { target: { value: "10" } });
  await screen.findByRole("option", { name: /C1/ }); fireEvent.change(screen.getByLabelText("Lớp học"), { target: { value: "5" } });
  await screen.findByText(/An ·/); await waitFor(() => expect(trainingClassApi.getById).toHaveBeenCalled());
  fireEvent.click(screen.getByRole("button", { name: "Lưu & tiếp" }));
  expect(screen.getByRole("alert")).toHaveTextContent("không khớp");
  expect(interviewApi.createBatch).not.toHaveBeenCalled();
});
