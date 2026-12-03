import LessonPlayerPage from "@/features/coursemanagement/pages/online-course/LessonPlayerPage";
import OnlineCourseCatalogPage from "@/features/coursemanagement/pages/online-course/OnlineCourseCatalogPage";
import OnlineCourseDetailPage from "@/features/coursemanagement/pages/online-course/OnlineCourseDetailPage";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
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

function renderWithRouter(initialEntry: string) {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });

  return render(
    <QueryClientProvider client={queryClient}>
      <MemoryRouter initialEntries={[initialEntry]}>
        <Routes>
          <Route path="/courses" element={<OnlineCourseCatalogPage />} />
          <Route path="/courses/:courseId" element={<OnlineCourseDetailPage />} />
          <Route
            path="/courses/:courseId/learn/:lessonId"
            element={<LessonPlayerPage />}
          />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

describe("Online Course Trainee UI Flow", () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it("filters courses in the catalog and allows enrolling", async () => {
    renderWithRouter("/courses");

    expect(
      await screen.findByText("React 19 & TypeScript Enterprise UI Architecture"),
    ).toBeInTheDocument();

    const searchInput = screen.getByPlaceholderText(
      "Search courses, skills, or instructors...",
    );
    fireEvent.change(searchInput, { target: { value: "React 19" } });

    expect(
      screen.getByText("React 19 & TypeScript Enterprise UI Architecture"),
    ).toBeInTheDocument();
    expect(
      screen.queryByText("PostgreSQL Data Modeling & Query Optimization"),
    ).not.toBeInTheDocument();

    const enrollButtons = screen.getAllByRole("button", { name: "Enroll Free" });
    fireEvent.click(enrollButtons[0]);

    expect(await screen.findByText("Resume Learning")).toBeInTheDocument();
  });

  it("renders course overview and syllabus details", async () => {
    renderWithRouter("/courses/course-spring-microservices");

    expect(
      await screen.findByRole("heading", {
        name: "Spring Boot Microservices & Event-Driven Systems",
      }),
    ).toBeInTheDocument();
    expect(screen.getByText("Course Syllabus")).toBeInTheDocument();
    expect(screen.getByText("Continue Learning")).toBeInTheDocument();
  });

  it("switches lesson types in LessonPlayerPage and marks lessons complete", async () => {
    renderWithRouter("/courses/course-spring-microservices/learn/les-sb-1-2");

    expect(
      await screen.findByRole("heading", {
        name: "AI Slide Deck: Database-per-Service & Snapshot Sync",
      }),
    ).toBeInTheDocument();

    expect(screen.getByText("Slide 1 of 3")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: /Next Slide/i }));
    expect(screen.getByText("Slide 2 of 3")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Mark as Complete" }));
    expect(await screen.findByRole("button", { name: "Completed" })).toBeInTheDocument();
  });
});
