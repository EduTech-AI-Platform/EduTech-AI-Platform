import StudentLandingPage from "@/app/pages/role-home/student/StudentLandingPage";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/shared/hooks/usePermissions", () => ({
  usePermissions: () => ({
    user: {
      email: "trainee@example.com",
      firstName: "Alex",
      lastName: "Rivera",
    },
    activeRole: "TRAINEE",
    hasPermission: () => true,
  }),
}));

vi.mock("@/shared/components/layout/MainLayout", () => ({
  MainLayout: ({ children }: { children: React.ReactNode }) => (
    <div data-testid="main-layout">{children}</div>
  ),
}));

vi.mock("@/app/pages/role-home/student/TraineeCurrentCoursesSection", () => ({
  TraineeCurrentCoursesSection: () => <div>Mock Assigned Classes</div>,
}));

describe("StudentLandingPage", () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it("renders English Coursera Learner Home with Continue Learning, My Learning, and FAMS quick links", async () => {
    const queryClient = new QueryClient({
      defaultOptions: { queries: { retry: false } },
    });

    render(
      <QueryClientProvider client={queryClient}>
        <MemoryRouter>
          <StudentLandingPage />
        </MemoryRouter>
      </QueryClientProvider>,
    );

    expect(await screen.findByText(/Alex Rivera/i)).toBeInTheDocument();
    expect(await screen.findByText("Continue Learning")).toBeInTheDocument();
    expect(
      await screen.findByRole("link", { name: /Resume Lesson/i }),
    ).toBeInTheDocument();

    expect(screen.getByRole("link", { name: /My Schedule/i })).toHaveAttribute(
      "href",
      "/my-calendar",
    );
    expect(screen.getByRole("link", { name: /Attendance/i })).toHaveAttribute(
      "href",
      "/my-attendance",
    );
    expect(screen.getByRole("link", { name: /Grades/i })).toHaveAttribute(
      "href",
      "/topic-marks",
    );

    expect(screen.getByRole("tab", { name: /My Learning/i })).toBeInTheDocument();
    expect(screen.getByRole("tab", { name: /Explore Courses/i })).toBeInTheDocument();
    expect(screen.getByRole("tab", { name: /Assigned Classes/i })).toBeInTheDocument();
  });
});
