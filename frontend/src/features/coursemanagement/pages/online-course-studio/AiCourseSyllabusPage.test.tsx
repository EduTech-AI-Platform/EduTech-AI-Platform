import AiCourseSyllabusPage from "@/features/coursemanagement/pages/online-course-studio/AiCourseSyllabusPage";
import type { StudioCourseSummary } from "@/features/coursemanagement/types/online-course.types";
import type {
  AiSettingsStatus,
  ApplySyllabusExistingCourseRequest,
  ApplySyllabusNewCourseRequest,
  GenerateSyllabusRequest,
  GenerateSyllabusResponse,
  SyllabusDraft,
} from "@/features/coursemanagement/types/online-course-syllabus-ai.types";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";

const { mockAxiosGet, mockAxiosPost, mockAxiosPut, mockAxiosDelete } =
  vi.hoisted(() => ({
    mockAxiosGet: vi.fn(),
    mockAxiosPost: vi.fn(),
    mockAxiosPut: vi.fn(),
    mockAxiosDelete: vi.fn(),
  }));

let currentActiveRole: "ADMIN" | "INSTRUCTOR" = "ADMIN";

vi.mock("@/shared/api/axios", () => ({
  default: {
    get: mockAxiosGet,
    post: mockAxiosPost,
    put: mockAxiosPut,
    delete: mockAxiosDelete,
  },
}));

vi.mock("@/shared/hooks/usePermissions", () => ({
  usePermissions: () => ({
    user: {
      email:
        currentActiveRole === "ADMIN"
          ? "admin@example.com"
          : "instructor@example.com",
      firstName: currentActiveRole === "ADMIN" ? "Admin" : "Jane",
      lastName: "User",
    },
    activeRole: currentActiveRole,
    hasPermission: () => true,
  }),
}));

vi.mock("@/shared/components/layout/MainLayout", () => ({
  MainLayout: ({ children }: { children: React.ReactNode }) => (
    <div data-testid="main-layout">{children}</div>
  ),
}));

function makeDraft(overrides: Partial<SyllabusDraft> = {}): SyllabusDraft {
  return {
    title: "Distributed Java Systems",
    subtitle: "Resilient cloud microservices",
    description: "Build observable microservices with Spring Boot.",
    category: "Backend & Cloud",
    level: "INTERMEDIATE",
    estimatedHours: 8,
    skills: ["Java 21", "Spring Boot"],
    learningOutcomes: ["Design bounded contexts"],
    modules: [
      {
        title: "Module 1: Foundations",
        description: "Core architecture",
        lessons: [
          {
            title: "Intro to Microservices",
            type: "VIDEO",
            durationMinutes: 12,
            summary: "Architecture overview",
          },
          {
            title: "Architecture Quiz",
            type: "QUIZ",
            durationMinutes: 10,
            summary: "Verify foundations",
          },
        ],
      },
    ],
    ...overrides,
  };
}

function makeCourseSummary(
  id: string,
  status: "DRAFT" | "ACTIVE",
  title = "Existing Studio Course",
): StudioCourseSummary {
  return {
    id,
    courseCode: id.toUpperCase(),
    versionNumber: 1,
    status,
    slug: id,
    title,
    subtitle: "Existing subtitle",
    description: "Existing description",
    category: "Backend & Cloud",
    level: "INTERMEDIATE",
    instructor: {
      name: "Jane User",
      title: "Lead Instructor",
      avatarInitials: "JU",
    },
    rating: 5,
    reviewCount: 0,
    enrolledCount: 0,
    estimatedHours: 6,
    thumbnailGradient: "from-blue-600 via-indigo-600 to-sky-500",
    skills: ["Java"],
    learningOutcomes: ["Master basics"],
    published: status === "ACTIVE",
    modules: [],
    moduleCount: 1,
    lessonCount: 2,
    totalMinutes: 25,
  };
}

function switchTab(tabLabel: RegExp) {
  const trigger = screen.getByRole("tab", { name: tabLabel });
  fireEvent.mouseDown(trigger, { button: 0 });
  fireEvent.click(trigger);
}

function renderSyllabusPage(initialEntry: string) {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });

  return render(
    <QueryClientProvider client={queryClient}>
      <MemoryRouter initialEntries={[initialEntry]}>
        <Routes>
          <Route path="/manage-courses" element={<div>Courses List</div>} />
          <Route
            path="/manage-courses/ai-syllabus"
            element={<AiCourseSyllabusPage />}
          />
          <Route
            path="/manage-courses/:courseId/ai-syllabus"
            element={<AiCourseSyllabusPage />}
          />
          <Route
            path="/manage-courses/:courseId"
            element={<div data-testid="builder-route">Course Builder Route</div>}
          />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

describe("AiCourseSyllabusPage", () => {
  let settingsState: AiSettingsStatus;
  let coursesById: Record<string, StudioCourseSummary>;
  let generateCallCount: number;

  beforeEach(() => {
    vi.clearAllMocks();
    window.localStorage.clear();
    currentActiveRole = "ADMIN";
    generateCallCount = 0;

    if (!globalThis.ResizeObserver) {
      globalThis.ResizeObserver = class {
        observe() {}
        unobserve() {}
        disconnect() {}
      };
    }

    settingsState = {
      configured: true,
      source: "DATABASE",
      maskedKey: "AIza...x9Qp",
      model: "gemini-2.5-flash",
      updatedAt: "2026-12-08T05:00:00",
    };

    coursesById = {
      "course-draft-1": makeCourseSummary(
        "course-draft-1",
        "DRAFT",
        "Draft Microservices Course",
      ),
      "course-active-2": makeCourseSummary(
        "course-active-2",
        "ACTIVE",
        "Published Active Course",
      ),
    };

    mockAxiosGet.mockImplementation(async (url: string) => {
      if (url === "/v1/studio/online-courses/ai/settings") {
        return { data: settingsState };
      }
      const match = /^\/v1\/studio\/online-courses\/([^/]+)$/.exec(url);
      if (match) {
        const course = coursesById[decodeURIComponent(match[1])];
        if (!course) {
          throw new Error("Course not found");
        }
        return { data: course };
      }
      throw new Error(`Unexpected GET ${url}`);
    });

    mockAxiosPut.mockImplementation(async (url: string, body: { apiKey: string; model?: string }) => {
      if (url === "/v1/studio/online-courses/ai/settings") {
        settingsState = {
          configured: true,
          source: "DATABASE",
          maskedKey: `${body.apiKey.slice(0, 4)}...${body.apiKey.slice(-4)}`,
          model: body.model || "gemini-2.5-flash",
          updatedAt: "2026-12-08T05:10:00",
        };
        return { data: settingsState };
      }
      throw new Error(`Unexpected PUT ${url}`);
    });

    mockAxiosDelete.mockImplementation(async (url: string) => {
      if (url === "/v1/studio/online-courses/ai/settings") {
        settingsState = {
          configured: true,
          source: "ENV",
          maskedKey: "AIza...env1",
          model: "gemini-2.5-flash",
          updatedAt: null,
        };
        return { data: settingsState };
      }
      throw new Error(`Unexpected DELETE ${url}`);
    });

    mockAxiosPost.mockImplementation(async (url: string, body: unknown) => {
      if (url === "/v1/studio/online-courses/ai/syllabus/generate") {
        generateCallCount += 1;
        const req = body as GenerateSyllabusRequest;
        const res: GenerateSyllabusResponse =
          generateCallCount === 1
            ? {
                assistantMessage: "Initial syllabus draft generated.",
                syllabus: makeDraft(),
                warnings: [],
              }
            : {
                assistantMessage: "Refined syllabus with observability module.",
                syllabus: makeDraft({
                  title: `Refined: ${req.currentDraft?.title ?? "Course"}`,
                }),
                warnings: ["Clamped duration for one lesson."],
              };
        return { data: res };
      }

      if (url === "/v1/studio/online-courses/ai/syllabus/apply") {
        const req = body as ApplySyllabusNewCourseRequest;
        return {
          data: makeCourseSummary("course-ai-101", "DRAFT", req.syllabus.title),
        };
      }

      const existingApplyMatch =
        /^\/v1\/studio\/online-courses\/([^/]+)\/ai\/syllabus\/apply$/.exec(url);
      if (existingApplyMatch) {
        const id = decodeURIComponent(existingApplyMatch[1]);
        const req = body as ApplySyllabusExistingCourseRequest;
        return {
          data: makeCourseSummary(
            id,
            coursesById[id]?.status ?? "DRAFT",
            req.courseMetadata?.title ?? coursesById[id]?.title ?? "Updated",
          ),
        };
      }

      throw new Error(`Unexpected POST ${url}`);
    });
  });

  it("supports multi-turn chat generate/refine, live Tree <-> JSON sync, and disables Apply on invalid JSON", async () => {
    renderSyllabusPage("/manage-courses/ai-syllabus");

    await screen.findByLabelText("Syllabus prompt");

    const createButton = screen.getByRole("button", {
      name: /Create Course \(Draft\)/i,
    });
    expect(createButton).toBeDisabled();

    // Turn 1: initial generation
    const promptBox = screen.getByLabelText("Syllabus prompt");
    fireEvent.change(promptBox, {
      target: { value: "Build a Distributed Java Systems course" },
    });
    fireEvent.click(screen.getByRole("button", { name: /^Generate$/i }));

    expect(
      await screen.findByText("Initial syllabus draft generated."),
    ).toBeInTheDocument();
    expect(screen.getByLabelText("Course Title")).toHaveValue(
      "Distributed Java Systems",
    );
    expect(createButton).toBeEnabled();

    // Turn 2: refinement passes currentDraft and history
    fireEvent.change(screen.getByLabelText("Syllabus prompt"), {
      target: { value: "Refine title and check durations" },
    });
    fireEvent.click(screen.getByRole("button", { name: /^Refine$/i }));

    expect(
      await screen.findByText("Refined syllabus with observability module."),
    ).toBeInTheDocument();
    expect(
      screen.getByText("Clamped duration for one lesson."),
    ).toBeInTheDocument();

    const generateCalls = mockAxiosPost.mock.calls.filter(
      ([u]) => u === "/v1/studio/online-courses/ai/syllabus/generate",
    );
    expect(generateCalls).toHaveLength(2);
    const secondReq = generateCalls[1][1] as GenerateSyllabusRequest;
    expect(secondReq.currentDraft?.title).toBe("Distributed Java Systems");
    expect(secondReq.history).toEqual([
      { role: "user", content: "Build a Distributed Java Systems course" },
      { role: "assistant", content: "Initial syllabus draft generated." },
    ]);

    // Switch to JSON Editor -> edit JSON -> verify Tree updates
    switchTab(/JSON Editor/i);
    const jsonTextarea = await screen.findByLabelText("Syllabus JSON Editor");
    const editedDraft = makeDraft({ title: "JSON Edited Course Title" });
    fireEvent.change(jsonTextarea, {
      target: { value: JSON.stringify(editedDraft, null, 2) },
    });

    switchTab(/Tree Preview/i);
    expect(await screen.findByLabelText("Course Title")).toHaveValue(
      "JSON Edited Course Title",
    );

    // Edit Tree -> verify JSON updates
    fireEvent.change(screen.getByLabelText("Course Title"), {
      target: { value: "Tree Edited Course Title" },
    });
    switchTab(/JSON Editor/i);
    expect(
      (screen.getByLabelText("Syllabus JSON Editor") as HTMLTextAreaElement)
        .value,
    ).toContain('"title": "Tree Edited Course Title"');

    // Invalid JSON shows validation banner & disables Create Course (Draft)
    fireEvent.change(screen.getByLabelText("Syllabus JSON Editor"), {
      target: { value: "{ broken json" },
    });
    expect(await screen.findByText("Invalid Syllabus JSON")).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: /Create Course \(Draft\)/i }),
    ).toBeDisabled();

    // Revert to last valid clears error and re-enables Create Course (Draft)
    fireEvent.click(
      screen.getByRole("button", { name: /Revert to last valid/i }),
    );
    expect(screen.queryByText("Invalid Syllabus JSON")).not.toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: /Create Course \(Draft\)/i }),
    ).toBeEnabled();
  });

  it("applies new course draft and navigates to the created course builder", async () => {
    renderSyllabusPage("/manage-courses/ai-syllabus");
    await screen.findByLabelText("Syllabus prompt");

    fireEvent.change(screen.getByLabelText("Syllabus prompt"), {
      target: { value: "Generate new Java course" },
    });
    fireEvent.click(screen.getByRole("button", { name: /^Generate$/i }));

    await screen.findByText("Initial syllabus draft generated.");
    fireEvent.click(
      screen.getByRole("button", { name: /Create Course \(Draft\)/i }),
    );

    expect(await screen.findByTestId("builder-route")).toBeInTheDocument();
    expect(mockAxiosPost).toHaveBeenCalledWith(
      "/v1/studio/online-courses/ai/syllabus/apply",
      expect.objectContaining({
        syllabus: expect.objectContaining({
          title: "Distributed Java Systems",
        }),
      }),
    );
  });

  it("supports Existing Course APPEND and DRAFT-only REPLACE confirmation flow", async () => {
    // 1. DRAFT course allows REPLACE with confirmation dialog
    const { unmount } = renderSyllabusPage(
      "/manage-courses/course-draft-1/ai-syllabus",
    );

    expect(
      await screen.findByRole("heading", {
        name: /Draft Microservices Course/i,
      }),
    ).toBeInTheDocument();

    const replaceButton = screen.getByRole("button", {
      name: /Replace Curriculum \(Draft Only\)/i,
    });
    expect(replaceButton).toBeEnabled();

    fireEvent.change(screen.getByLabelText("Syllabus prompt"), {
      target: { value: "Generate 2 modules" },
    });
    fireEvent.click(screen.getByRole("button", { name: /^Generate$/i }));
    await screen.findByText("Initial syllabus draft generated.");

    const generateCall = mockAxiosPost.mock.calls.find(
      ([u]) => u === "/v1/studio/online-courses/ai/syllabus/generate",
    );
    expect((generateCall?.[1] as GenerateSyllabusRequest).targetCourseId).toBe(
      "course-draft-1",
    );

    // Switch to REPLACE mode and click Apply -> opens confirmation modal
    fireEvent.click(replaceButton);
    fireEvent.click(screen.getByRole("button", { name: /Apply to Course/i }));

    expect(
      await screen.findByText("Replace Existing Curriculum?"),
    ).toBeInTheDocument();
    fireEvent.click(
      screen.getByRole("button", { name: /Yes, Replace Curriculum/i }),
    );

    expect(await screen.findByTestId("builder-route")).toBeInTheDocument();
    expect(mockAxiosPost).toHaveBeenCalledWith(
      "/v1/studio/online-courses/course-draft-1/ai/syllabus/apply",
      expect.objectContaining({
        mode: "REPLACE",
        updateCourseMetadata: false,
      }),
    );

    unmount();
    generateCallCount = 0;

    // 2. ACTIVE course disables REPLACE and applies in APPEND mode directly
    renderSyllabusPage("/manage-courses/course-active-2/ai-syllabus");
    expect(
      await screen.findByRole("heading", { name: /Published Active Course/i }),
    ).toBeInTheDocument();

    expect(
      screen.getByRole("button", { name: /Replace Curriculum \(Draft Only\)/i }),
    ).toBeDisabled();
    expect(
      screen.getByText(/Replace is disabled because this course is not in Draft status/i),
    ).toBeInTheDocument();

    fireEvent.change(screen.getByLabelText("Syllabus prompt"), {
      target: { value: "Add bonus module" },
    });
    fireEvent.click(screen.getByRole("button", { name: /^Generate$/i }));
    await screen.findByText("Initial syllabus draft generated.");

    fireEvent.click(screen.getByRole("button", { name: /Apply to Course/i }));

    expect(await screen.findByTestId("builder-route")).toBeInTheDocument();
    expect(mockAxiosPost).toHaveBeenCalledWith(
      "/v1/studio/online-courses/course-active-2/ai/syllabus/apply",
      expect.objectContaining({
        mode: "APPEND",
        updateCourseMetadata: false,
      }),
    );
  });

  it("cancels an in-flight generation via AbortController", async () => {
    let capturedSignal: AbortSignal | undefined;
    mockAxiosPost.mockImplementation((url: string, _body: unknown, config?: { signal?: AbortSignal }) => {
      if (url === "/v1/studio/online-courses/ai/syllabus/generate") {
        capturedSignal = config?.signal;
        return new Promise((_resolve, reject) => {
          config?.signal?.addEventListener("abort", () => {
            const err = new Error("canceled");
            err.name = "AbortError";
            reject(err);
          });
        });
      }
      throw new Error(`Unexpected POST ${url}`);
    });

    renderSyllabusPage("/manage-courses/ai-syllabus");
    await screen.findByLabelText("Syllabus prompt");

    fireEvent.change(screen.getByLabelText("Syllabus prompt"), {
      target: { value: "Slow generation prompt" },
    });
    fireEvent.click(screen.getByRole("button", { name: /^Generate$/i }));

    const cancelButton = await screen.findByRole("button", { name: /Cancel/i });
    expect(capturedSignal?.aborted).toBe(false);

    fireEvent.click(cancelButton);
    expect(capturedSignal?.aborted).toBe(true);

    await waitFor(() => {
      expect(screen.queryByRole("button", { name: /Cancel/i })).not.toBeInTheDocument();
    });
    expect(
      screen.getByRole("button", { name: /Create Course \(Draft\)/i }),
    ).toBeDisabled();
  });

  it("sends courseMetadata without modules when updateCourseMetadata is checked, and clears JSON error via Tree Editor edit", async () => {
    renderSyllabusPage("/manage-courses/course-draft-1/ai-syllabus");
    await screen.findByRole("heading", { name: /Draft Microservices Course/i });

    fireEvent.change(screen.getByLabelText("Syllabus prompt"), {
      target: { value: "Generate curriculum" },
    });
    fireEvent.click(screen.getByRole("button", { name: /^Generate$/i }));
    await screen.findByText("Initial syllabus draft generated.");

    // Introduce invalid JSON in JSON Editor -> Apply disabled
    switchTab(/JSON Editor/i);
    fireEvent.change(await screen.findByLabelText("Syllabus JSON Editor"), {
      target: { value: "{ invalid" },
    });
    expect(await screen.findByText("Invalid Syllabus JSON")).toBeInTheDocument();
    const applyButton = screen.getByRole("button", { name: /Apply to Course/i });
    expect(applyButton).toBeDisabled();

    // Fix by editing a field in Tree Editor -> clears jsonError and re-enables Apply
    switchTab(/Tree Preview/i);
    fireEvent.change(await screen.findByLabelText("Course Title"), {
      target: { value: "Tree Fixed Course Title" },
    });
    expect(screen.queryByText("JSON Validation Error")).not.toBeInTheDocument();
    expect(applyButton).toBeEnabled();

    // Enable updateCourseMetadata checkbox and apply in REPLACE mode
    fireEvent.click(
      screen.getByLabelText(/Also update course title, summary, skills/i),
    );
    fireEvent.click(
      screen.getByRole("button", { name: /Replace Curriculum \(Draft Only\)/i }),
    );
    fireEvent.click(applyButton);
    expect(
      await screen.findByText("Replace Existing Curriculum?"),
    ).toBeInTheDocument();
    fireEvent.click(
      screen.getByRole("button", { name: /Yes, Replace Curriculum/i }),
    );

    expect(await screen.findByTestId("builder-route")).toBeInTheDocument();
    const applyCall = mockAxiosPost.mock.calls.find(
      ([u]) => u === "/v1/studio/online-courses/course-draft-1/ai/syllabus/apply",
    );
    const sentPayload = applyCall?.[1] as ApplySyllabusExistingCourseRequest;
    expect(sentPayload.mode).toBe("REPLACE");
    expect(sentPayload.updateCourseMetadata).toBe(true);
    expect(sentPayload.courseMetadata).toBeDefined();
    expect(sentPayload.courseMetadata?.title).toBe("Tree Fixed Course Title");
    expect((sentPayload.courseMetadata as unknown as { modules?: unknown })?.modules).toBeUndefined();
  });

  it("persists conversation, draft, and unsent prompt across Back navigation and warns before leaving unsaved work", async () => {
    const firstRender = renderSyllabusPage("/manage-courses/ai-syllabus");
    await screen.findByLabelText("Syllabus prompt");

    // Generate a draft
    fireEvent.change(screen.getByLabelText("Syllabus prompt"), {
      target: { value: "Design a Spring Cloud course" },
    });
    fireEvent.click(screen.getByRole("button", { name: /^Generate$/i }));
    await screen.findByText("Initial syllabus draft generated.");

    // Type an unsent follow-up prompt
    fireEvent.change(screen.getByLabelText("Syllabus prompt"), {
      target: { value: "Add a capstone case study module" },
    });

    // Clicking Back with unsaved work opens confirmation dialog
    fireEvent.click(screen.getByRole("button", { name: /All Courses/i }));
    expect(
      await screen.findByText("Leave AI Syllabus Generator?"),
    ).toBeInTheDocument();

    // Confirm leave (keeping draft saved)
    fireEvent.click(
      screen.getByRole("button", { name: /Leave \(Keep Draft Saved\)/i }),
    );
    expect(await screen.findByText("Courses List")).toBeInTheDocument();
    firstRender.unmount();

    // Re-entering AI Syllabus page restores chat history, draft, and unsent prompt
    renderSyllabusPage("/manage-courses/ai-syllabus");
    expect(
      await screen.findByText("Initial syllabus draft generated."),
    ).toBeInTheDocument();
    expect(screen.getByLabelText("Course Title")).toHaveValue(
      "Distributed Java Systems",
    );
    expect(screen.getByLabelText("Syllabus prompt")).toHaveValue(
      "Add a capstone case study module",
    );
    expect(screen.getByText("Auto-saved")).toBeInTheDocument();
  });

  it("preserves prompt on network error and allows retrying without losing conversation", async () => {
    let shouldFail = true;
    mockAxiosPost.mockImplementation(async (url: string) => {
      if (url === "/v1/studio/online-courses/ai/syllabus/generate") {
        if (shouldFail) {
          throw new Error("Network Error");
        }
        const res: GenerateSyllabusResponse = {
          assistantMessage: "Recovered after retry.",
          syllabus: makeDraft({ title: "Recovered Course" }),
          warnings: [],
        };
        return { data: res };
      }
      throw new Error(`Unexpected POST ${url}`);
    });

    renderSyllabusPage("/manage-courses/ai-syllabus");
    await screen.findByLabelText("Syllabus prompt");

    fireEvent.change(screen.getByLabelText("Syllabus prompt"), {
      target: { value: "Create a resilient Kubernetes course" },
    });
    fireEvent.click(screen.getByRole("button", { name: /^Generate$/i }));

    // Error banner with Retry appears and prompt is restored to textarea
    expect(
      await screen.findByText(/Last request did not complete/i),
    ).toBeInTheDocument();
    expect(screen.getByLabelText("Syllabus prompt")).toHaveValue(
      "Create a resilient Kubernetes course",
    );

    // Clicking Retry succeeds and renders generated syllabus
    shouldFail = false;
    fireEvent.click(screen.getByRole("button", { name: /^Retry$/i }));
    expect(
      await screen.findByText("Recovered after retry."),
    ).toBeInTheDocument();
    expect(screen.getByLabelText("Course Title")).toHaveValue(
      "Recovered Course",
    );
  });
});
