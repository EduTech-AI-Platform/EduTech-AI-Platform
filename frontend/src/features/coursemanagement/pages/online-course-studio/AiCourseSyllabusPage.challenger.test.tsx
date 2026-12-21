import AiCourseSyllabusPage from "@/features/coursemanagement/pages/online-course-studio/AiCourseSyllabusPage";
import type { StudioCourseSummary } from "@/features/coursemanagement/types/online-course.types";
import type {
  AiSettingsStatus,
  GenerateSyllabusResponse,
  SyllabusDraft,
} from "@/features/coursemanagement/types/online-course-syllabus-ai.types";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen } from "@testing-library/react";
import { Link, MemoryRouter, Route, Routes } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";

const { mockAxiosGet, mockAxiosPost } = vi.hoisted(() => ({
  mockAxiosGet: vi.fn(),
  mockAxiosPost: vi.fn(),
}));

vi.mock("@/shared/api/axios", () => ({
  default: {
    get: mockAxiosGet,
    post: mockAxiosPost,
    put: vi.fn(),
    delete: vi.fn(),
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
    <div data-testid="main-layout">
      <nav>
        <Link to="/manage-courses/ai-syllabus">Go New Course</Link>
        <Link to="/manage-courses/course-active-2/ai-syllabus">
          Go Active Course
        </Link>
      </nav>
      {children}
    </div>
  ),
}));

function makeDraft(title = "Generated Draft"): SyllabusDraft {
  return {
    title,
    subtitle: "Sub",
    description: "Desc",
    category: "Backend & Cloud",
    level: "INTERMEDIATE",
    estimatedHours: 6,
    skills: ["Java 21"],
    learningOutcomes: ["Design APIs"],
    modules: [
      {
        title: "Module 1",
        description: "Core",
        lessons: [
          {
            title: "Lesson 1",
            type: "VIDEO",
            durationMinutes: 12,
            summary: "Intro",
          },
        ],
      },
    ],
  };
}

function makeCourseSummary(
  id: string,
  status: "DRAFT" | "ACTIVE",
  title: string,
): StudioCourseSummary {
  return {
    id,
    courseCode: id.toUpperCase(),
    versionNumber: 1,
    status,
    slug: id,
    title,
    subtitle: "Sub",
    description: "Desc",
    category: "Backend & Cloud",
    level: "INTERMEDIATE",
    instructor: {
      name: "Admin User",
      title: "Lead Instructor",
      avatarInitials: "AU",
    },
    rating: 5,
    reviewCount: 0,
    enrolledCount: 0,
    estimatedHours: 6,
    thumbnailGradient: "from-blue-600 via-indigo-600 to-sky-500",
    skills: ["Java"],
    learningOutcomes: ["Outcome"],
    published: status === "ACTIVE",
    modules: [],
    moduleCount: 1,
    lessonCount: 1,
    totalMinutes: 12,
  };
}

function renderWithNav(initialEntry: string) {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  return render(
    <QueryClientProvider client={queryClient}>
      <MemoryRouter initialEntries={[initialEntry]}>
        <Routes>
          <Route
            path="/manage-courses/ai-syllabus"
            element={<AiCourseSyllabusPage />}
          />
          <Route
            path="/manage-courses/:courseId/ai-syllabus"
            element={<AiCourseSyllabusPage />}
          />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

describe("AiCourseSyllabusPage Gate 2 Challenger Probes", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    window.localStorage.clear();
    if (!globalThis.ResizeObserver) {
      globalThis.ResizeObserver = class {
        observe() {}
        unobserve() {}
        disconnect() {}
      };
    }

    const settings: AiSettingsStatus = {
      configured: true,
      source: "DATABASE",
      maskedKey: "AIza...x9Qp",
      model: "gemini-2.5-flash",
      updatedAt: null,
    };

    const courses: Record<string, StudioCourseSummary> = {
      "course-draft-1": makeCourseSummary(
        "course-draft-1",
        "DRAFT",
        "Draft Course 1",
      ),
      "course-active-2": makeCourseSummary(
        "course-active-2",
        "ACTIVE",
        "Active Course 2",
      ),
    };

    mockAxiosGet.mockImplementation(async (url: string) => {
      if (url === "/v1/studio/online-courses/ai/settings") {
        return { data: settings };
      }
      const match = /^\/v1\/studio\/online-courses\/([^/]+)$/.exec(url);
      if (match) {
        return { data: courses[decodeURIComponent(match[1])] };
      }
      throw new Error(`Unexpected GET ${url}`);
    });

    mockAxiosPost.mockImplementation(async (url: string) => {
      if (url === "/v1/studio/online-courses/ai/syllabus/generate") {
        const res: GenerateSyllabusResponse = {
          assistantMessage: "Draft 1 ready.",
          syllabus: makeDraft("Course 1 Draft"),
          warnings: [],
        };
        return { data: res };
      }
      throw new Error(`Unexpected POST ${url}`);
    });
  });

  it("resets chat messages, draft, and applyMode when switching courseId routes", async () => {
    renderWithNav("/manage-courses/course-draft-1/ai-syllabus");
    await screen.findByRole("heading", { name: /Draft Course 1/i });

    fireEvent.change(screen.getByLabelText("Syllabus prompt"), {
      target: { value: "Generate for course 1" },
    });
    fireEvent.click(screen.getByRole("button", { name: /^Generate$/i }));
    await screen.findByText("Draft 1 ready.");
    expect(screen.getByLabelText("Course Title")).toHaveValue("Course 1 Draft");

    // Select REPLACE mode and check metadata update on course-draft-1
    fireEvent.click(
      screen.getByRole("button", { name: /Replace Curriculum \(Draft Only\)/i }),
    );
    const metaCheckbox = screen.getByRole("checkbox", {
      name: /Also update course title, summary, skills/i,
    });
    fireEvent.click(metaCheckbox);
    expect(metaCheckbox).toHaveAttribute("aria-checked", "true");

    // Navigate to another course (/manage-courses/course-active-2/ai-syllabus)
    fireEvent.click(screen.getByRole("link", { name: /Go Active Course/i }));
    await screen.findByRole("heading", { name: /Active Course 2/i });

    // Previous course's conversation, draft, and checkboxes should be cleared
    expect(screen.queryByText("Draft 1 ready.")).not.toBeInTheDocument();
    expect(screen.queryByLabelText("Course Title")).not.toBeInTheDocument();
    expect(
      screen.getByRole("checkbox", {
        name: /Also update course title, summary, skills/i,
      }),
    ).toHaveAttribute("aria-checked", "false");
    expect(
      screen.getByRole("button", { name: /Apply to Course/i }),
    ).toBeDisabled();
  });

  it("disables Apply when required Course Title is cleared to whitespace in Tree Editor", async () => {
    renderWithNav("/manage-courses/ai-syllabus");
    await screen.findByLabelText("Syllabus prompt");

    fireEvent.change(screen.getByLabelText("Syllabus prompt"), {
      target: { value: "Generate course" },
    });
    fireEvent.click(screen.getByRole("button", { name: /^Generate$/i }));
    await screen.findByText("Draft 1 ready.");

    const createBtn = screen.getByRole("button", {
      name: /Create Course \(Draft\)/i,
    });
    expect(createBtn).toBeEnabled();

    // Clear Course Title to whitespace-only in Tree Editor
    fireEvent.change(screen.getByLabelText("Course Title"), {
      target: { value: "   " },
    });

    // Should disable Apply because title fails syllabusDraftSchema (.trim().min(1))
    expect(createBtn).toBeDisabled();
    expect(screen.getByText("JSON Validation Error")).toBeInTheDocument();

    // Restoring a valid title in Tree Editor clears the error and re-enables Apply
    fireEvent.change(screen.getByLabelText("Course Title"), {
      target: { value: "Recovered Valid Course Title" },
    });
    expect(createBtn).toBeEnabled();
    expect(screen.queryByText("JSON Validation Error")).not.toBeInTheDocument();
  });

  it("aborts an in-flight generation when switching courseId routes mid-request", async () => {
    let capturedSignal: AbortSignal | undefined;
    mockAxiosPost.mockImplementation(
      (url: string, _body: unknown, config?: { signal?: AbortSignal }) => {
        if (url === "/v1/studio/online-courses/ai/syllabus/generate") {
          capturedSignal = config?.signal;
          return new Promise(() => {
            // Never resolves unless aborted
          });
        }
        throw new Error(`Unexpected POST ${url}`);
      },
    );

    renderWithNav("/manage-courses/course-draft-1/ai-syllabus");
    await screen.findByRole("heading", { name: /Draft Course 1/i });

    fireEvent.change(screen.getByLabelText("Syllabus prompt"), {
      target: { value: "Long running request" },
    });
    fireEvent.click(screen.getByRole("button", { name: /^Generate$/i }));
    await screen.findByRole("button", { name: /Cancel/i });
    expect(capturedSignal?.aborted).toBe(false);

    // Switch courseId mid-flight -> previous workspace unmounts and aborts request
    fireEvent.click(screen.getByRole("link", { name: /Go Active Course/i }));
    await screen.findByRole("heading", { name: /Active Course 2/i });

    expect(capturedSignal?.aborted).toBe(true);
    expect(
      screen.queryByText(/Generating structured syllabus/i),
    ).not.toBeInTheDocument();
  });
});
