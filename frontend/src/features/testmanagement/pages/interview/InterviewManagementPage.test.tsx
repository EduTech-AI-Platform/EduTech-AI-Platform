import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import type { ReactNode } from "react";
import InterviewManagementPage from "./InterviewManagementPage";
import { interviewApi, type InterviewScheduleRow } from "@/features/testmanagement/api/interview.api";

vi.mock("@/shared/components/layout/MainLayout", () => ({ MainLayout: ({ children }: { children: ReactNode }) => <>{children}</> }));
const canEdit = vi.hoisted(() => vi.fn(() => true));
vi.mock("@/shared/hooks/usePermissions", () => ({ usePermissions: () => ({ hasPermission: canEdit }) }));
vi.mock("@/features/testmanagement/hooks/useAssessmentDepartments", () => ({ useAssessmentDepartments: () => ({ tenantOptions: [], departmentsQuery: {}, isAccessError: false }) }));
vi.mock("@/features/testmanagement/api/interview.api", () => ({ interviewApi: { schedules: vi.fn(), schedule: vi.fn(), scheduleSessions: vi.fn(), renewGuestLink: vi.fn(), get: vi.fn() } }));
vi.mock("@/features/testmanagement/api/interview-template.api", () => ({ interviewTemplateApi: { list: vi.fn() } }));
const pendingReviews = vi.hoisted(() => ({ listPending: vi.fn() }));
vi.mock("@/features/interview/api/interview_http.api", () => ({ createPendingReviewHttpGateway: () => pendingReviews }));
vi.mock("@/features/usermanagement/api/department-user.api", () => ({ departmentUserApi: { getDepartmentUsers: vi.fn() } }));
vi.mock("@/features/usermanagement/api/user.api", () => ({ userApi: { getById: vi.fn().mockResolvedValue({ firstName: "An" }) } }));

function mockSchedule(schedule: InterviewScheduleRow) {
  vi.mocked(interviewApi.schedules).mockResolvedValue({ content: [schedule], totalPages: 1, totalElements: 1 });
  vi.mocked(interviewApi.schedule).mockResolvedValue(schedule);
}

function renderPage() {
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <MemoryRouter initialEntries={["/interviews"]}>
        <Routes>
          <Route path="/interviews" element={<InterviewManagementPage />} />
          <Route path="/interviews/schedules/:scheduleId" element={<InterviewManagementPage />} />
          <Route path="/interviews/create" element={<h1>New schedule</h1>} />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  );
}
beforeEach(() => {
  canEdit.mockReturnValue(true);
  vi.mocked(interviewApi.schedule).mockImplementation(async id => {
    const result = await vi.mocked(interviewApi.schedules).mock.results[0].value;
    const row = result.content.find((item: { id: string }) => item.id === id);
    if (!row) throw new Error("Unknown schedule");
    return row;
  });
  pendingReviews.listPending.mockResolvedValue({ content: [], totalElements: 0, totalPages: 0, number: 0 });
  vi.mocked(interviewApi.schedules).mockResolvedValue({ content: [], totalPages: 0, totalElements: 0 });
});
afterEach(() => { cleanup(); vi.clearAllMocks(); });

it("opens the separate create page from the empty state", async () => {
  renderPage(); expect(await screen.findByText("No interviews scheduled yet.")).toBeInTheDocument();
  fireEvent.click(screen.getByRole("button", { name: "Create schedule" }));
  expect(screen.getByRole("heading", { name: "New schedule" })).toBeInTheDocument();
});

it("retries when the schedule list fails", async () => {
  vi.mocked(interviewApi.schedules).mockRejectedValueOnce(new Error("unavailable"));
  renderPage(); expect(await screen.findByRole("alert")).toHaveTextContent("Could not load schedules");
  fireEvent.click(screen.getByRole("button", { name: "Retry" }));
  expect(await screen.findByText("No interviews scheduled yet.")).toBeInTheDocument();
});

it("shows the schedule name and current confirmation count", async () => {
  mockSchedule({ id: "s1", kind: "INDIVIDUAL", start: null, end: null, participants: 4, guestLinkId: null, name: "Phỏng vấn Java", confirmed: 2 });
  renderPage();
  expect(await screen.findByText("Phỏng vấn Java")).toBeInTheDocument();
  expect(screen.getByRole("progressbar")).toHaveAttribute("value", "2");
  expect(screen.getByText("Not scheduled")).toBeInTheDocument();
  expect(screen.getByText("2 / 4")).toBeInTheDocument();
  vi.mocked(interviewApi.scheduleSessions).mockResolvedValue([]);
  fireEvent.click(screen.getByRole("button", { name: /View schedule:/ }));
  expect(await screen.findByText("Total candidates")).toBeInTheDocument();
  expect(screen.getByText("Unconfirmed")).toBeInTheDocument();
  expect(screen.getByText("Interview template")).toBeInTheDocument();
});

it("shows an unnamed legacy schedule without inventing a count", async () => {
  vi.mocked(interviewApi.schedules).mockResolvedValue({ content: [{ id: "s2", kind: "LEGACY", start: null, end: null, participants: 1, guestLinkId: null }], totalPages: 1, totalElements: 1 });
  renderPage();
  expect(await screen.findByText("Legacy interview · S2")).toBeInTheDocument();
  expect(screen.getByText("Unavailable")).toBeInTheDocument();
});

it("opens an empty guest schedule and renews its link", async () => {
  mockSchedule({ id: "schedule-1", kind: "GUEST", start: "2030-01-01T10:00:00Z", end: "2030-01-01T11:00:00Z", participants: 0, guestLinkId: "link-1" });
  vi.mocked(interviewApi.scheduleSessions).mockResolvedValue([]);
  vi.mocked(interviewApi.renewGuestLink).mockResolvedValue({ url: "https://example.test/new-link" });
  renderPage(); fireEvent.click(await screen.findByRole("button", { name: /Renew guest link:/ }));
  expect(await screen.findByText(/The previous link will stop working/)).toBeInTheDocument();
  expect(interviewApi.renewGuestLink).not.toHaveBeenCalled();
  fireEvent.click(screen.getByRole("button", { name: "Confirm renewal" }));
  expect(await screen.findByText("No candidates registered yet.")).toBeInTheDocument();
  expect(interviewApi.schedule).toHaveBeenCalledWith("schedule-1");
  expect(interviewApi.renewGuestLink).toHaveBeenCalledWith("link-1");
  expect(await screen.findByLabelText("New guest link")).toHaveValue("https://example.test/new-link");
});

it("links to the reports waiting for review when there are some", async () => {
  pendingReviews.listPending.mockResolvedValue({ content: [], totalElements: 4, totalPages: 4, number: 0 });
  renderPage();
  expect(await screen.findByRole("link", { name: "Pending reviews (4)" })).toHaveAttribute("href", "/interviews/review");
  expect(pendingReviews.listPending).toHaveBeenCalledWith(0, 1);
});

it("hides the pending reviews link when nothing is waiting", async () => {
  pendingReviews.listPending.mockResolvedValue({ content: [], totalElements: 0, totalPages: 0, number: 0 });
  renderPage();
  await waitFor(() => expect(pendingReviews.listPending).toHaveBeenCalled());
  expect(screen.queryByRole("link", { name: /Pending reviews/ })).not.toBeInTheDocument();
});

it("keeps a guest schedule readable without offering mutations to a read-only teacher", async () => {
  canEdit.mockReturnValue(false);
  mockSchedule({ id: "schedule-2", kind: "GUEST", start: null, end: null, participants: 0, guestLinkId: "link-2", confirmed: 0 });
  vi.mocked(interviewApi.scheduleSessions).mockResolvedValue([]);
  renderPage();
  expect(await screen.findByText("No sign-ups")).toBeInTheDocument();
  expect(screen.queryByRole("progressbar")).not.toBeInTheDocument();
  expect(screen.queryByRole("button", { name: "Create schedule" })).not.toBeInTheDocument();
  fireEvent.click(screen.getByRole("button", { name: /View schedule:/ }));
  fireEvent.mouseDown(await screen.findByRole("tab", { name: "Candidates" }), { button: 0 });
  expect(await screen.findByText("No candidates registered yet.")).toBeInTheDocument();
  expect(screen.queryByRole("button", { name: "Renew guest link" })).not.toBeInTheDocument();
});

it("searches schedules on the server together with the status filter", async () => {
  renderPage();
  fireEvent.change(screen.getByLabelText("Session status"), { target: { value: "READY" } });
  fireEvent.change(screen.getByLabelText("Search schedules"), { target: { value: "Java" } });
  await waitFor(() => expect(interviewApi.schedules).toHaveBeenLastCalledWith(0, "READY", "Java"));
});

it("opens candidate management with per-candidate actions", async () => {
  mockSchedule({ id: "s1", kind: "INDIVIDUAL", start: null, end: null, participants: 1, guestLinkId: null });
  vi.mocked(interviewApi.scheduleSessions).mockResolvedValue([{ id: "candidate", departmentId: 10, candidate: { key: "u:1", userId: 1, participantId: null }, contactName: "An", status: "INVITED", createdAt: "", startedAt: null, endedAt: null, plannedStartAt: null, plannedEndAt: null, history: [] }]);
  renderPage();
  fireEvent.click(await screen.findByRole("button", { name: /Manage candidates:/ }));
  expect(await screen.findByText("An")).toBeInTheDocument();
  expect(screen.getByRole("button", { name: "Reschedule" })).toBeInTheDocument();
  expect(screen.getByRole("button", { name: "Cancel interview" })).toBeInTheDocument();
});
