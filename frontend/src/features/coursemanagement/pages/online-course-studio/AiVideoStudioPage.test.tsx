import { lessonMediaApi } from "@/features/coursemanagement/api/lesson-media.api";
import { onlineCourseApi } from "@/features/coursemanagement/api/online-course.api";
import { VideoWorkspace } from "@/features/coursemanagement/components/video-studio/VideoWorkspace";
import { LessonEditorDialog } from "@/features/coursemanagement/components/online-course-studio/LessonEditorDialog";
import AiSlideStudioPage from "@/features/coursemanagement/pages/online-course-studio/AiSlideStudioPage";
import AiVideoStudioPage from "@/features/coursemanagement/pages/online-course-studio/AiVideoStudioPage";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createOnlineCourseAxiosMock } from "@/features/coursemanagement/api/online-course.test-mock";
import axiosInstance from "@/shared/api/axios";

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

describe("AiVideoStudioPage", () => {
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

  afterEach(() => {
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  function renderPage(url = "/ai-video-studio") {
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    return render(
      <QueryClientProvider client={client}>
        <MemoryRouter initialEntries={[url]}>
          <Routes>
            <Route path="/ai-slide-studio" element={<AiSlideStudioPage />} />
            <Route path="/ai-video-studio" element={<AiVideoStudioPage />} />
          </Routes>
        </MemoryRouter>
      </QueryClientProvider>,
    );
  }

  it("opens the requested video lesson with a compact course menu", async () => {
    const course = await onlineCourseApi.getStudioCourseDetail("course-spring-microservices");
    const lesson = course.modules.flatMap(module => module.lessons).find(item => item.type === "VIDEO")!;
    renderPage(`/ai-video-studio?courseId=${course.id}&lessonId=${lesson.id}`);
    expect(await screen.findByRole("heading", {name: "AI Video Studio"})).toBeInTheDocument();
    await waitFor(() => expect(screen.getByRole("navigation", {name: "Lessons"}).querySelector('[aria-current="page"]')).toHaveTextContent(lesson.title));
    expect(await screen.findByRole("radiogroup", {name: /create your video/})).toBeInTheDocument();
    expect(screen.queryByRole("button", {name: /Generate PPTX Slides/})).not.toBeInTheDocument();
    fireEvent.keyDown(screen.getByRole("button", {name: "Course actions"}), {key: "Enter"});
    expect(await screen.findByRole("menuitem", {name: "Open Slide Studio"})).toHaveAttribute("href",
      `/ai-slide-studio?courseId=${course.id}&lessonId=${lesson.id}`);
  });

  it("generates and downloads slides in Slide Studio without video controls", async () => {
    renderPage("/ai-slide-studio");
    expect(await screen.findByRole("heading", {name: "AI Slide Studio"})).toBeInTheDocument();
    expect(await screen.findByRole("button", { name: "Import .pptx" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Import .docx" })).toBeInTheDocument();
    fireEvent.change(screen.getByRole("combobox", {name: "Narration language"}), {target: {value: "VI"}});
    fireEvent.click(await screen.findByRole("button", {name: /Generate PPTX Slides/}));
    expect(await screen.findByRole("button", {name: /Slide Deck \(4\)/})).toBeInTheDocument();
    expect((screen.getByLabelText(/Presenter Notes/) as HTMLTextAreaElement).value).toContain("Ở phần này");
    expect(screen.getByRole("button", {name: /Download \.pptx/})).toBeEnabled();
    expect(screen.queryByRole("button", {name: /Compose & Sync Video/})).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole("link", {name: "Open Video Studio"}));
    expect(await screen.findByRole("heading", {name: "AI Video Studio"})).toBeInTheDocument();
    await waitFor(() => expect(screen.getByRole("button", {name: "Create video", exact: true})).toBeEnabled());
    expect(screen.getAllByRole("img", {name: /^Slide \d+$/})).toHaveLength(4);
    expect(screen.queryByRole("textbox")).not.toBeInTheDocument();
  });

  it("still opens a slide lesson explicitly linked from Slide Studio", async () => {
    const course = await onlineCourseApi.getStudioCourseDetail("course-spring-microservices");
    const lesson = course.modules.flatMap(module => module.lessons).find(item => item.type === "SLIDE")!;
    renderPage(`/ai-slide-studio?courseId=${course.id}&lessonId=${lesson.id}`);
    const link = await screen.findByRole("link", { name: "Open Video Studio" });
    await waitFor(() => expect(link).toHaveAttribute("href", `/ai-video-studio?courseId=${course.id}&lessonId=${lesson.id}`));
    fireEvent.click(link);
    const workspace = await screen.findByRole("region", { name: "Lesson media workspace" });
    expect(within(workspace).getByRole("heading", { name: lesson.title })).toBeInTheDocument();
    expect(screen.getByRole("navigation", { name: "Lessons" })).not.toHaveTextContent(lesson.title);
  });

  it("creates a video from a single prompt and leaves the saved slide deck available", async () => {
    vi.stubEnv("VITE_USE_MOCK_MEDIA", "true");
    const generate = vi.spyOn(lessonMediaApi, "generatePromptVideo");
    try {
      renderPage("/ai-slide-studio");
      fireEvent.click(await screen.findByRole("button", {name: /Generate PPTX Slides/}));
      await screen.findByLabelText(/Presenter Notes/);
      fireEvent.click(screen.getByRole("link", {name: "Open Video Studio"}));
      expect(await screen.findByRole("button", {name: "Create video", exact: true})).toBeEnabled();
      expect(screen.queryByLabelText("Video style")).not.toBeInTheDocument();
      fireEvent.click(screen.getByRole("radio", {name: "From a description"}));
      expect(screen.queryByLabelText(/Storyboard format|Learning Objectives|AI Narration Voice/)).not.toBeInTheDocument();
      expect(screen.getByRole("button", {name: "Create video", exact: true})).toBeDisabled();
      fireEvent.change(screen.getByLabelText("Describe the video you want"), {target: {value: "Explain API Gateway with a simple example"}});
      fireEvent.click(screen.getByRole("button", {name: "Create video", exact: true}));
      await waitFor(() => expect(generate).toHaveBeenCalledWith(expect.objectContaining({
        courseId: expect.any(String), lessonId: expect.any(String),
        lessonTitle: expect.any(String), lessonSummary: expect.any(String),
        prompt: "Explain API Gateway with a simple example", onProgress: expect.any(Function),
      })));
      expect(await screen.findByRole("region", { name: "Video chapters" })).toBeInTheDocument();
      expect(screen.queryByRole("region", { name: "Outline review" })).not.toBeInTheDocument();
      expect(screen.queryByLabelText("Describe the video you want")).not.toBeInTheDocument();
      fireEvent.click(screen.getByRole("button", {name: "Create new video"}));
      fireEvent.click(screen.getByRole("radio", {name: "From saved slides"}));
      await waitFor(() => expect(screen.getAllByRole("img", {name: /^Slide \d+$/})).toHaveLength(4));
      expect(screen.getByRole("button", {name: "Create video", exact: true})).toBeEnabled();
      fireEvent.click(screen.getByRole("button", {name: /Back to current video/}));
      expect(await screen.findByRole("region", { name: "Video chapters" })).toBeInTheDocument();
    } finally {
      generate.mockRestore();
    }
  });

  it("composes the saved slides and regenerates only the selected slide", async () => {
    const compose = vi.spyOn(lessonMediaApi, "composeLectureVideo");
    const regenerate = vi.spyOn(lessonMediaApi, "regenerateSlides");
    renderPage();
    const voice = await screen.findByLabelText("Narration voice");
    fireEvent.change(voice, { target: { value: "en-GB-Wavenet-C" } });
    fireEvent.click(await screen.findByRole("button", { name: "Create video", exact: true }));
    const actions = await screen.findByRole("button", { name: "Video actions" });
    const original = compose.mock.calls[0][0].slides;
    expect(original.length).toBeGreaterThan(1);
    await waitFor(async () => {
      const course = await onlineCourseApi.getStudioCourseDetail("course-spring-microservices");
      const lesson = course.modules[0].lessons.find((item) => item.type === "VIDEO");
      expect(lesson?.voiceId).toBe("en-GB-Wavenet-C");
      expect(lesson?.slides).toHaveLength(original.length);
    });
    fireEvent.keyDown(actions, { key: "Enter" });
    fireEvent.click(await screen.findByRole("menuitem", { name: "Regenerate selected slides" }));
    const dialog = screen.getByRole("dialog");
    fireEvent.click(within(dialog).getAllByRole("checkbox")[1]);
    fireEvent.click(within(dialog).getByRole("button", { name: "Regenerate" }));
    await waitFor(() => expect(regenerate).toHaveBeenCalledWith(expect.objectContaining({
      slideIds: [original[1].id],
      slides: expect.arrayContaining([expect.objectContaining({ id: original[1].id, narrationScript: original[1].narrationScript })]),
    })));
    expect(await screen.findByRole("button", { name: "Create new video" })).toBeInTheDocument();
  });

  it("reviews and revises an outline before proceeding, then regenerates only the chosen scene", async () => {
    vi.stubEnv("VITE_USE_MOCK_MEDIA", "true");
    vi.stubEnv("VITE_PROMPT_REVIEW", "true");
    const generate = vi.spyOn(lessonMediaApi, "generatePromptVideo");
    const feedback = vi.spyOn(lessonMediaApi, "sendOutlineFeedback");
    const proceed = vi.spyOn(lessonMediaApi, "proceedPromptPlan");
    const regenerate = vi.spyOn(lessonMediaApi, "regenerateScene");
    renderPage();
    fireEvent.click(await screen.findByRole("radio", { name: "From a description" }));
    fireEvent.click(screen.getByRole("radio", { name: "Explain a concept" }));
    fireEvent.click(screen.getByText("Advanced options"));
    fireEvent.change(screen.getByLabelText("Language"), { target: { value: "en-US" } });
    expect(screen.getByLabelText("Audience")).toHaveAttribute("maxlength", "180");
    fireEvent.change(screen.getByLabelText("Audience"), { target: { value: "Junior developers" } });
    fireEvent.click(screen.getByRole("radio", { name: "2 min" }));
    fireEvent.click(screen.getByLabelText("Review outline before generating video"));
    fireEvent.click(screen.getByRole("button", { name: "Create video", exact: true }));

    const review = await screen.findByRole("region", { name: "Outline review" });
    expect(generate).toHaveBeenCalledWith(expect.objectContaining({ options: {
      language: "en-US", audience: "Junior developers", targetDurationSec: 120, review: true,
    } }));
    expect(screen.queryByRole("region", { name: "Video chapters" })).not.toBeInTheDocument();
    const instruction = "Include a request and response in the example.";
    fireEvent.change(await within(review).findByLabelText("Outline feedback"), { target: { value: instruction } });
    fireEvent.click(within(review).getByRole("button", { name: "Send" }));
    await waitFor(() => expect(within(review).getByLabelText("Outline feedback")).toHaveValue(""));
    const point = within(review).getByText(/Work through a concrete example/);
    const section = point.closest("details")!;
    expect(section).not.toHaveAttribute("open");
    fireEvent.click(section.querySelector("summary")!);
    expect(section).toHaveAttribute("open");
    const [planId] = feedback.mock.calls[0];
    expect(feedback).toHaveBeenCalledWith(planId, instruction, expect.any(Function));
    for (const note of ["Use a browser.", "Include a troubleshooting example."]) {
      fireEvent.change(within(review).getByLabelText("Outline feedback"), { target: { value: note } });
      fireEvent.click(within(review).getByRole("button", { name: "Send" }));
      await waitFor(() => expect(within(review).queryByDisplayValue(note)).not.toBeInTheDocument());
    }
    expect(await within(review).findByText("You’ve reached the revision limit.")).toBeInTheDocument();
    expect(within(review).queryByLabelText("Outline feedback")).not.toBeInTheDocument();
    fireEvent.click(within(review).getByRole("button", { name: "Create video from this outline" }));

    const chapters = await screen.findByRole("region", { name: "Video chapters" });
    expect(proceed).toHaveBeenCalledWith(planId, expect.any(Function));
    const example = within(chapters).getAllByRole("listitem")[0];
    fireEvent.click(within(example).getByRole("button", { name: "Regenerate this section" }));
    const dialog = screen.getByRole("dialog");
    fireEvent.change(within(dialog).getByLabelText("Scene instruction (optional)"), { target: { value: "Trace the exchange step by step." } });
    fireEvent.click(within(dialog).getByRole("button", { name: "Regenerate", exact: true }));
    await waitFor(() => expect(regenerate).toHaveBeenCalledWith(expect.any(String), "sc1", "Trace the exchange step by step.", expect.any(Function)));
    const transcript = await screen.findByRole("tab", { name: "Transcript" });
    fireEvent.mouseDown(transcript, { button: 0, ctrlKey: false });
    expect(await screen.findByRole("button", { name: /Trace the exchange step by step/ })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Review the important steps/ })).toBeInTheDocument();
  });

  it("uses the real prompt API unless the mock adapter is explicitly enabled", async () => {
    vi.stubEnv("VITE_USE_MOCK_MEDIA", "false");
    const post = vi.mocked(axiosInstance.post).mockResolvedValueOnce({ data: {
      id: "job-1", courseId: 1, lessonId: 2, step: "PROMPT_PLAN", status: "QUEUED", planId: "plan-1",
    } });
    const get = vi.mocked(axiosInstance.get).mockResolvedValueOnce({ data: {
      id: "job-1", courseId: 1, lessonId: 2, step: "PROMPT_PLAN", status: "AWAITING_REVIEW", planId: "plan-1",
    } });
    const result = await lessonMediaApi.generatePromptVideo({
      courseId: "1", lessonId: "2", prompt: "Explain recursion", options: { review: true },
    });
    expect(post).toHaveBeenCalledWith("/v1/lesson-media/jobs/prompt-video", {
      courseId: 1, lessonId: 2, prompt: "Explain recursion", options: { review: true },
    });
    expect(get).toHaveBeenCalledWith("/v1/lesson-media/jobs/job-1");
    expect(result).toMatchObject({ status: "AWAITING_REVIEW", planId: "plan-1" });
  });

  it("loads the authorized VTT track and seeks to the chapter's measured timestamp", async () => {
    const subtitlesUrl = "/api/v1/lesson-media/videos/123abc/subtitles.vtt";
    const get = vi.mocked(axiosInstance.get).mockResolvedValueOnce({
      data: new Blob(["WEBVTT"], { type: "text/vtt" }),
    });
    const revokeObjectURL = vi.fn();
    vi.stubGlobal("URL", class extends URL {
      static createObjectURL = () => "blob:captions";
      static revokeObjectURL = revokeObjectURL;
    });
    vi.spyOn(lessonMediaApi, "getLessonJob").mockResolvedValue({
      id: "job-2", courseId: "1", lessonId: "2", topicPrompt: "Recursion", objectives: "", voiceId: "voice",
      step: "PROMPT_VIDEO", status: "SUCCEEDED", stage: "DONE", progressPercent: 100, statusMessage: "Ready",
      version: 1, slideDeck: [], slideAssets: [], updatedAt: new Date().toISOString(), rendererVersion: "chromium-timeline-v3",
      videoUrl: "/preview.mp4", subtitlesUrl, chapters: [{ sceneId: "sc1", title: "Worked example", startSeconds: 3.25 }],
      transcript: [{ sceneId: "sc1", beatId: "b1", startSeconds: 3.25, timestamp: "00:03", text: "Factorial example" }],
      warnings: ["A scene was simplified."],
    });
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    const { container, unmount } = render(<QueryClientProvider client={client}>
      <MemoryRouter><VideoWorkspace courseId="1" lesson={{
        id: "2", moduleId: "1", order: 1, type: "VIDEO", title: "Recursion", summary: "", durationMinutes: 1,
      }} onApplyToLesson={vi.fn()} /></MemoryRouter>
    </QueryClientProvider>);
    fireEvent.click(await screen.findByRole("button", { name: /Worked example/ }));
    expect(container.querySelector("video")?.currentTime).toBe(3.25);
    fireEvent.mouseDown(screen.getByRole("tab", {name: "Transcript"}), {button: 0, ctrlKey: false});
    expect(screen.getByRole("button", {name: /Factorial example/})).toHaveAttribute("aria-current", "true");
    await waitFor(() => expect(container.querySelector("track")).toHaveAttribute("src", "blob:captions"));
    expect(get).toHaveBeenCalledWith("/v1/lesson-media/videos/123abc/subtitles.vtt", expect.objectContaining({ responseType: "blob" }));
    unmount();
    expect(revokeObjectURL).toHaveBeenCalledWith("blob:captions");
  });

  it("switches lessons from the folder tree", async () => {
    const course = await onlineCourseApi.getStudioCourseDetail("course-spring-microservices");
    const lesson = course.modules.flatMap(module => module.lessons).filter(item => item.type === "VIDEO").slice(-1)[0];
    renderPage();
    const nav = await screen.findByRole("navigation", {name: "Lessons"});
    await waitFor(() => expect(nav.querySelectorAll("button").length).toBeGreaterThan(1));
    const target = Array.from(nav.querySelectorAll("button")).find(button => button.textContent?.includes(lesson.title))!;
    fireEvent.click(target);
    expect(target).toHaveAttribute("aria-current", "page");
    expect(screen.getByRole("region", {name: "Lesson media workspace"})).toHaveTextContent(lesson.title);
  });

  it("shows only the selected course and switches its lessons using the dropdown", async () => {
    const courses = await onlineCourseApi.getStudioCourses();
    const first = courses[0];
    const second = courses[1];
    renderPage();
    const select = await screen.findByRole("combobox", {name: "Course"});
    await waitFor(() => expect(select).toHaveValue(first.id));
    const nav = screen.getByRole("navigation", {name: "Lessons"});
    expect(nav).not.toHaveTextContent(first.title);
    expect(nav).toHaveTextContent(first.modules[0].lessons.find(lesson => lesson.type === "VIDEO")!.title);
    for (const lesson of first.modules.flatMap(module => module.lessons).filter(lesson => lesson.type !== "VIDEO")) {
      expect(nav).not.toHaveTextContent(lesson.title);
    }
    fireEvent.change(select, {target: {value: second.id}});
    expect(select).toHaveValue(second.id);
    expect(screen.getByRole("navigation", {name: "Lessons"})).not.toHaveTextContent(first.title);
  });

  it.each([
    "courseId=course-spring-microservices&lessonId=missing",
    "courseId=missing",
    "lessonId=missing",
  ])("does not fall back for unavailable context: %s", async (params) => {
    renderPage(`/ai-video-studio?${params}`);
    expect(await screen.findByRole("alert")).toHaveTextContent("Course or lesson unavailable");
    expect(screen.queryByRole("button", {name: "Create video", exact: true})).not.toBeInTheDocument();
  });

  it("rejects a requested deck that is not the current lesson deck", async () => {
    const course = await onlineCourseApi.getStudioCourseDetail("course-spring-microservices");
    const lesson = course.modules.flatMap(module => module.lessons).find(item => item.type === "VIDEO")!;
    renderPage(`/ai-video-studio?courseId=${course.id}&lessonId=${lesson.id}&deckId=wrong-deck`);
    expect(await screen.findByRole("alert")).toHaveTextContent("slide deck is unavailable");
    expect(screen.queryByRole("button", {name: "Create video", exact: true})).not.toBeInTheDocument();
  });

  it("links to the two studios and preserves the lesson draft", async () => {
    const course = await onlineCourseApi.getStudioCourseDetail("course-spring-microservices");
    const lesson = course.modules.flatMap(module => module.lessons).find(item => item.type === "VIDEO")!;
    const client = new QueryClient({defaultOptions: {queries: {retry: false}}});
    render(<QueryClientProvider client={client}><MemoryRouter>
      <LessonEditorDialog open onOpenChange={vi.fn()} courseId={course.id} lesson={lesson} onSave={vi.fn()} />
    </MemoryRouter></QueryClientProvider>);
    fireEvent.change(screen.getByLabelText("Lesson Title"), {target: {value: "Unsaved title"}});
    expect(screen.getByLabelText("Lesson Title")).toHaveValue("Unsaved title");
    expect(screen.getByRole("link", {name: "Open Slide Studio"})).toHaveAttribute("target", "_blank");
    expect(screen.getByRole("link", {name: "Open Video Studio"})).toHaveAttribute("href",
      `/ai-video-studio?courseId=${course.id}&lessonId=${lesson.id}`);
  });

  it("deep-links via ?courseId&lessonId and pre-populates Learning Objectives from lesson summary", async () => {
    const course = await onlineCourseApi.getStudioCourseDetail(
      "course-spring-microservices",
    );
    const allLessons = course.modules.flatMap((m) => m.lessons);
    const targetLesson =
      allLessons.find((l) => l.type === "SLIDE") ?? allLessons[0];
    const videoLessons = allLessons.filter((l) => l.type === "VIDEO");
    const nonMediaLessons = allLessons.filter(
      (l) => l.type !== "SLIDE" && l.type !== "VIDEO",
    );

    renderPage(`/ai-slide-studio?courseId=${course.id}&lessonId=${targetLesson.id}`);

    expect(
      await screen.findByRole("heading", { name: "AI Slide Studio" }),
    ).toBeInTheDocument();

    let lessonSelect!: HTMLSelectElement;
    await waitFor(() => {
      lessonSelect = screen.getByLabelText(/^Lesson \(/i) as HTMLSelectElement;
      expect(lessonSelect.value).toBe(targetLesson.id);
      for (const videoLesson of videoLessons) {
        expect(lessonSelect).toHaveTextContent(`${videoLesson.title} [VIDEO]`);
      }
      for (const excluded of nonMediaLessons) {
        expect(lessonSelect).not.toHaveTextContent(excluded.title);
      }
    });

    if (targetLesson.summary) {
      const objectivesInput = (await screen.findByLabelText(
        /Learning Objectives/i,
      )) as HTMLTextAreaElement;
      expect(objectivesInput.value).toContain(targetLesson.summary);
    }

    const firstVideoLesson = videoLessons[0];
    expect(firstVideoLesson).toBeDefined();
    fireEvent.change(lessonSelect, { target: { value: firstVideoLesson.id } });
    const workspace = await screen.findByRole("region", {
      name: "Lesson media workspace",
    });
    expect(
      within(workspace).getByRole("heading", { name: firstVideoLesson.title }),
    ).toBeInTheDocument();
  });
});
