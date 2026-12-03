import OnlineCourseBuilderPage from "@/features/coursemanagement/pages/online-course-studio/OnlineCourseBuilderPage";
import OnlineCourseStudioListPage from "@/features/coursemanagement/pages/online-course-studio/OnlineCourseStudioListPage";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/shared/hooks/usePermissions", () => ({
  usePermissions: () => ({
    user: {
      email: "admin@example.com",
      firstName: "Admin",
      lastName: "User",
    },
    activeRole: "ADMIN",
    hasPermission: () => true,
  }),
}));

vi.mock("@/shared/components/layout/MainLayout", () => ({
  MainLayout: ({ children }: { children: React.ReactNode }) => (
    <div data-testid="main-layout">{children}</div>
  ),
}));

function renderStudio(initialEntry: string) {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });

  return render(
    <QueryClientProvider client={queryClient}>
      <MemoryRouter initialEntries={[initialEntry]}>
        <Routes>
          <Route path="/manage-courses" element={<OnlineCourseStudioListPage />} />
          <Route
            path="/manage-courses/:courseId"
            element={<OnlineCourseBuilderPage />}
          />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

describe("Online Course Studio Admin UI Flow", () => {
  beforeEach(() => {
    localStorage.clear();
    if (!globalThis.ResizeObserver) {
      globalThis.ResizeObserver = class {
        observe() {}
        unobserve() {}
        disconnect() {}
      };
    }
  });

  it("lists courses, creates a new Draft course, and opens the builder", async () => {
    renderStudio("/manage-courses");

    expect(
      await screen.findByRole("heading", { name: "Online Course Studio" }),
    ).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: /Create Course/i }));
    fireEvent.change(screen.getByLabelText("Course Title"), {
      target: { value: "GraphQL Federation Deep Dive" },
    });
    fireEvent.click(
      screen.getByRole("button", { name: /Create Draft & Open Builder/i }),
    );

    expect(
      await screen.findByRole("heading", { name: "GraphQL Federation Deep Dive" }),
    ).toBeInTheDocument();
    expect(screen.getByText("Draft")).toBeInTheDocument();
  });

  it("adds a module, opens Lesson Editor, generates AI slides, and saves the lesson", async () => {
    renderStudio("/manage-courses/course-spring-microservices");

    expect(
      await screen.findByRole("heading", {
        name: "Spring Boot Microservices & Event-Driven Systems",
      }),
    ).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: /Add Module/i }));
    fireEvent.change(screen.getByLabelText("Module Title"), {
      target: { value: "Module 3: Observability" },
    });
    fireEvent.click(screen.getByRole("button", { name: /Create Module/i }));

    expect(await screen.findByText("Module 3: Observability")).toBeInTheDocument();

    fireEvent.click(
      screen.getByRole("button", { name: /Add Lesson to Module 3/i }),
    );

    fireEvent.change(screen.getByLabelText("Lesson Title"), {
      target: { value: "Distributed Tracing with OpenTelemetry" },
    });

    fireEvent.click(screen.getByRole("button", { name: /Generate PPTX Slides/i }));
    expect(
      await screen.findByRole("button", { name: /Slide Deck \(4\)/i }),
    ).toBeInTheDocument();

    fireEvent.click(
      screen.getByRole("button", { name: /Compose & Sync Video/i }),
    );

    fireEvent.click(screen.getByRole("button", { name: /Create Lesson/i }));

    expect(
      await screen.findByText("Distributed Tracing with OpenTelemetry"),
    ).toBeInTheDocument();
  });
});
