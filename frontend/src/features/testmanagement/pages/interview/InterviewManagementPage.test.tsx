import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import type { ReactNode } from "react";
import InterviewManagementPage from "./InterviewManagementPage";
import { interviewApi } from "@/features/testmanagement/api/interview.api";

vi.mock("@/shared/components/layout/MainLayout", () => ({ MainLayout: ({ children }: { children: ReactNode }) => <>{children}</> }));
vi.mock("@/shared/hooks/usePermissions", () => ({ usePermissions: () => ({ hasPermission: () => true }) }));
vi.mock("@/features/testmanagement/hooks/useAssessmentDepartments", () => ({ useAssessmentDepartments: () => ({ tenantOptions: [], departmentsQuery: {}, isAccessError: false }) }));
vi.mock("@/features/testmanagement/api/interview.api", () => ({ interviewApi: { schedules: vi.fn(), scheduleSessions: vi.fn(), renewGuestLink: vi.fn(), get: vi.fn() } }));
vi.mock("@/features/testmanagement/api/interview-template.api", () => ({ interviewTemplateApi: { list: vi.fn() } }));
vi.mock("@/features/usermanagement/api/department-user.api", () => ({ departmentUserApi: { getDepartmentUsers: vi.fn() } }));

function renderPage() { render(<QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}><MemoryRouter initialEntries={["/interviews"]}><Routes><Route path="/interviews" element={<InterviewManagementPage />} /><Route path="/interviews/create" element={<h1>Trang tạo lịch</h1>} /></Routes></MemoryRouter></QueryClientProvider>); }
beforeEach(() => vi.mocked(interviewApi.schedules).mockResolvedValue({ content: [], totalPages: 0, totalElements: 0 }));
afterEach(() => { cleanup(); vi.clearAllMocks(); });

it("opens the separate create page from the empty state", async () => {
  renderPage(); expect(await screen.findByText("Chưa có lịch phỏng vấn.")).toBeInTheDocument();
  fireEvent.click(screen.getByRole("button", { name: "Tạo lịch phỏng vấn" }));
  expect(screen.getByRole("heading", { name: "Trang tạo lịch" })).toBeInTheDocument();
});

it("retries when the schedule list fails", async () => {
  vi.mocked(interviewApi.schedules).mockRejectedValueOnce(new Error("unavailable"));
  renderPage(); expect(await screen.findByRole("alert")).toHaveTextContent("Không thể tải danh sách lịch");
  fireEvent.click(screen.getByRole("button", { name: "Thử lại" }));
  expect(await screen.findByText("Chưa có lịch phỏng vấn.")).toBeInTheDocument();
});

it("opens an empty guest schedule and renews its link", async () => {
  vi.mocked(interviewApi.schedules).mockResolvedValue({ content: [{ id: "schedule-1", kind: "GUEST", start: "2030-01-01T10:00:00Z", end: "2030-01-01T11:00:00Z", participants: 0, guestLinkId: "link-1" }], totalPages: 1, totalElements: 1 });
  vi.mocked(interviewApi.scheduleSessions).mockResolvedValue([]);
  vi.mocked(interviewApi.renewGuestLink).mockResolvedValue({ url: "https://example.test/new-link" });
  renderPage(); fireEvent.click(await screen.findByRole("button", { name: "Xem chi tiết lịch" }));
  expect(await screen.findByText("Chưa có ứng viên đăng ký.")).toBeInTheDocument();
  fireEvent.click(screen.getByRole("button", { name: "Tạo lại link" }));
  expect(await screen.findByLabelText("Link guest mới")).toHaveValue("https://example.test/new-link");
});
