import { render, screen, fireEvent } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { expect, it, vi, beforeEach } from "vitest";
import type { ReactNode } from "react";
import InterviewDashboardPage from "./InterviewDashboardPage";

const state = vi.hoisted(() => ({ get: vi.fn(), create: false }));
vi.mock("@/shared/api/axios", () => ({ default: { get: state.get } }));
vi.mock("@/shared/hooks/usePermissions", () => ({ usePermissions: () => ({ hasPermission: () => state.create }) }));
vi.mock("@/shared/components/page/PageScaffold", () => ({
  PageScaffold: ({ children, primaryAction }: { children: ReactNode; primaryAction: ReactNode }) => <>{primaryAction}{children}</>,
}));
const data = {
  sampledAt: "2026-12-15T12:00:00", upcoming: 1, active: 0, pending: 1, failed: 0,
  activity: [{ day: "2026-12-01", purpose: "COURSE_AUDIT", count: 3 }],
  schedule: [{ id: "one", scheduleId: "upcoming", title: "Java basics", status: "INVITED" }],
  reviews: [{ id: "two", title: "API design", status: "PENDING_REVIEW" }],
};
const mount = () => render(<MemoryRouter><InterviewDashboardPage/></MemoryRouter>);
beforeEach(() => { state.get.mockReset(); state.create = false; });

it("keeps schedule and report links distinct and switches the local date window", async () => {
  state.get.mockResolvedValue({ data });
  mount();
  expect(await screen.findByRole("link", { name: /Java basics/ })).toHaveAttribute("href", "/interviews/schedules/upcoming");
  expect(screen.getByRole("link", { name: /API design/ })).toHaveAttribute("href", "/interviews/two/report");
  expect(screen.queryByText("Create schedule")).toBeNull();
  expect(screen.getByText(/No interviews completed/)).toBeInTheDocument();
  fireEvent.click(screen.getByText("30 days"));
  expect(screen.getByRole("img", { name: /1 Dec · 3/ })).toBeInTheDocument();
});

it("recovers from a failed read and shows the create action only to creators", async () => {
  state.create = true;
  state.get.mockRejectedValueOnce(new Error()).mockResolvedValueOnce({ data: { ...data, reviews: [], schedule: [] } });
  mount();
  fireEvent.click(await screen.findByText("Try again"));
  expect(await screen.findByText("No reports need your attention.")).toBeInTheDocument();
  expect(screen.getByRole("link", { name: /Create schedule/ })).toHaveAttribute("href", "/interviews/create");
});
