import OnlineCourseBuilderPage from "@/features/coursemanagement/pages/online-course-studio/OnlineCourseBuilderPage";
import OnlineCourseStudioListPage from "@/features/coursemanagement/pages/online-course-studio/OnlineCourseStudioListPage";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { createOnlineCourseAxiosMock } from "@/features/coursemanagement/api/online-course.test-mock";

const mockBackend = createOnlineCourseAxiosMock();

vi.mock("@/shared/api/axios", () => ({
  default: {
    get: vi.fn((url: string, config?: { params?: Record<string, string> }) =>
      mockBackend.get(url, config),
    ),
    post: vi.fn((url: string, body?: unknown) => mockBackend.post(url, body)),
    put: vi.fn((url: string, body?: unknown) => mockBackend.put(url, body)),
    patch: vi.fn((url: string, body?: unknown) => mockBackend.patch(url, body)),
    delete: vi.fn((url: string) => mockBackend.delete(url)),
  },
}));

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
    mockBackend.reset();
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

  it("adds a module and saves a lesson before opening media tools", async () => {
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

    expect(screen.getByText("Save this lesson before generating media.")).toBeInTheDocument();
    expect(screen.queryByRole("button", {name: /Compose & Sync Video/i})).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: /Create Lesson/i }));

    expect(
      await screen.findByText("Distributed Tracing with OpenTelemetry"),
    ).toBeInTheDocument();

    fireEvent.click(screen.getAllByRole("button", { name: /Edit Lesson/i }).at(-1)!);
    expect(screen.getByRole("link", { name: "Open Slide Studio" })).toHaveAttribute("target", "_blank");
    expect(screen.getByRole("link", { name: "Open Video Studio" })).toHaveAttribute("target", "_blank");
    fireEvent.click(screen.getByRole("button", { name: /Save Lesson/i }));
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
  });
});
