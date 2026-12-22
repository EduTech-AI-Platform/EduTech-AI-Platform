import { MediaQueuePopover } from "@/features/coursemanagement/components/online-course-studio/SlideQueueFloatingWidget";
import {
  SlideGenerationQueueProvider,
  useSlideGenerationQueue,
  type TrackSlideJobInput,
} from "@/features/coursemanagement/context/SlideGenerationQueueContext";
import type { LessonMediaJob } from "@/features/coursemanagement/types/lesson-media.types";
import notificationReducer from "@/shared/notification/store/notificationSlice";
import { configureStore } from "@reduxjs/toolkit";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { Provider } from "react-redux";
import { MemoryRouter, Route, Routes, useLocation } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const {
  mockGetLessonJob,
  mockGetJobById,
  mockGetRecentSlideJobs,
  mockGetRecentMediaJobs,
  mockToastSuccess,
  mockToastInfo,
  mockToastError,
} = vi.hoisted(() => ({
  mockGetLessonJob: vi.fn(),
  mockGetJobById: vi.fn(),
  mockGetRecentSlideJobs: vi.fn(),
  mockGetRecentMediaJobs: vi.fn(),
  mockToastSuccess: vi.fn(),
  mockToastInfo: vi.fn(),
  mockToastError: vi.fn(),
}));

vi.mock("@/features/coursemanagement/api/lesson-media.api", () => ({
  shouldUseMockMediaAdapter: () => false,
  lessonMediaApi: {
    getLessonJob: mockGetLessonJob,
    getJobById: mockGetJobById,
    getRecentSlideJobs: mockGetRecentSlideJobs,
    getRecentMediaJobs: mockGetRecentMediaJobs,
  },
}));

vi.mock("@/shared/hooks/usePermissions", () => ({
  usePermissions: () => ({
    activeRole: "COURSE_MANAGER",
    hasPermission: () => true,
    user: {
      id: "teacher-1",
      email: "teacher@example.com",
      role: "COURSE_MANAGER",
    },
  }),
}));

vi.mock("sonner", () => ({
  toast: {
    success: mockToastSuccess,
    info: mockToastInfo,
    error: mockToastError,
  },
}));

function LocationDisplay() {
  const location = useLocation();
  return (
    <div data-testid="current-location">
      {location.pathname}
      {location.search}
    </div>
  );
}

const DEFAULT_SLIDE_INPUT: TrackSlideJobInput[] = [
  {
    jobId: "job-slide-1",
    courseId: "10",
    lessonId: "20",
    lessonTitle: "Spring Security Filters",
    courseTitle: "Java Backend",
    status: "RUNNING",
    progressPercent: 45,
    statusMessage: "Rendering slides...",
  },
];

function TriggerTrackButton({
  inputs = DEFAULT_SLIDE_INPUT,
  label = "Enqueue Test Job",
}: {
  inputs?: TrackSlideJobInput[];
  label?: string;
}) {
  const { trackJobs } = useSlideGenerationQueue();
  return (
    <button type="button" onClick={() => trackJobs(inputs)}>
      {label}
    </button>
  );
}

function createTestStore() {
  return configureStore({
    reducer: {
      auth: () => ({
        user: {
          id: "teacher-1",
          email: "teacher@example.com",
          role: "COURSE_MANAGER",
        },
        isAuthenticated: true,
      }),
      notification: notificationReducer,
    },
  });
}

function renderWidget(inputs?: TrackSlideJobInput[]) {
  const store = createTestStore();
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });

  const rendered = render(
    <Provider store={store}>
      <QueryClientProvider client={queryClient}>
        <MemoryRouter initialEntries={["/courses/10/builder"]}>
          <SlideGenerationQueueProvider>
            <TriggerTrackButton inputs={inputs} />
            <MediaQueuePopover />
            <Routes>
              <Route path="*" element={<LocationDisplay />} />
            </Routes>
          </SlideGenerationQueueProvider>
        </MemoryRouter>
      </QueryClientProvider>
    </Provider>,
  );

  return { ...rendered, store };
}

describe("MediaQueuePopover (Compact Pill + Popover) & SlideGenerationQueueContext", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    window.localStorage.clear();
    mockGetRecentSlideJobs.mockResolvedValue([]);
    mockGetRecentMediaJobs.mockResolvedValue([]);
    mockGetJobById.mockResolvedValue(null);
    if (!globalThis.ResizeObserver) {
      globalThis.ResizeObserver = class {
        observe() {}
        unobserve() {}
        disconnect() {}
      };
    }
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it("starts collapsed as a compact pill on enqueue, opens popover on click, polls completion, notifies, and navigates to AI Slide Studio", async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });

    const succeededJob: LessonMediaJob = {
      id: "job-slide-1",
      courseId: "10",
      lessonId: "20",
      step: "SLIDE_GENERATION",
      status: "SUCCEEDED",
      progressPercent: 100,
      statusMessage: "Completed",
      version: 1,
      voiceId: "en-US-AriaNeural",
      topicPrompt: "Spring Security Filters",
      objectives: "",
      slideDeck: [
        {
          id: "s-1",
          order: 1,
          title: "Filter Chain",
          bullets: ["SecurityFilterChain"],
          narrationScript: "Hello",
          durationSeconds: 30,
        },
      ],
      slideAssets: [],
      transcript: [],
      updatedAt: new Date().toISOString(),
    };
    mockGetJobById.mockResolvedValue(succeededJob);

    const { store } = renderWidget();

    // Enqueue job while on another page (/courses/10/builder)
    fireEvent.click(screen.getByRole("button", { name: /Enqueue Test Job/i }));

    // Compact pill is rendered collapsed by default (does not auto-expand over workspace)
    const pill = await screen.findByRole("button", {
      name: "AI Slide Generation Queue",
    });
    expect(pill).toHaveAttribute("aria-expanded", "false");
    expect(screen.getByText("Generating (1) · 45%")).toBeInTheDocument();
    expect(screen.queryByText("Spring Security Filters")).not.toBeInTheDocument();

    // Click pill to open popover
    fireEvent.click(pill);
    expect(pill).toHaveAttribute("aria-expanded", "true");
    expect(screen.getByText("Spring Security Filters")).toBeInTheDocument();

    // Click pill again to collapse
    fireEvent.click(pill);
    expect(pill).toHaveAttribute("aria-expanded", "false");
    expect(screen.queryByText("Spring Security Filters")).not.toBeInTheDocument();

    // Advance timer to trigger poll (3000ms)
    await act(async () => {
      await vi.advanceTimersByTimeAsync(3200);
    });

    await waitFor(() => {
      expect(mockGetJobById).toHaveBeenCalledWith("job-slide-1", "10", "20");
    });

    await waitFor(() => {
      expect(mockToastSuccess).toHaveBeenCalledWith(
        expect.stringContaining("Spring Security Filters"),
        expect.objectContaining({
          action: expect.objectContaining({
            label: "Open AI Slide Studio",
          }),
        }),
      );
    });

    expect(store.getState().notification.items).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          title: "AI Slides Ready: Spring Security Filters",
          actionUrl: "/ai-slide-studio?courseId=10&lessonId=20",
        }),
      ]),
    );

    // Re-open popover and click job to navigate & auto-close
    fireEvent.click(pill);
    fireEvent.click(screen.getByRole("button", { name: /Open Studio/i }));
    expect(screen.getByTestId("current-location")).toHaveTextContent(
      "/ai-slide-studio?courseId=10&lessonId=20",
    );
    expect(pill).toHaveAttribute("aria-expanded", "false");
  });

  it("tracks video job completion, fires VIDEO_GENERATION notification, and navigates to AI Video Studio", async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });

    const succeededVideo: LessonMediaJob = {
      id: "job-video-1",
      courseId: "10",
      lessonId: "20",
      step: "VIDEO_COMPOSE",
      status: "SUCCEEDED",
      progressPercent: 100,
      statusMessage: "Video ready",
      version: 2,
      voiceId: "en-US-Wavenet-F",
      topicPrompt: "Spring Security Video",
      objectives: "",
      videoDurationSeconds: 135,
      slideDeck: [],
      slideAssets: [],
      transcript: [],
      updatedAt: new Date().toISOString(),
    };
    mockGetJobById.mockResolvedValue(succeededVideo);

    const { store } = renderWidget([
      {
        jobId: "job-video-1",
        kind: "VIDEO",
        courseId: "10",
        lessonId: "20",
        lessonTitle: "Spring Security Video",
        courseTitle: "Java Backend",
        step: "VIDEO_COMPOSE",
        status: "RUNNING",
        progressPercent: 60,
        statusMessage: "Rendering video...",
      },
    ]);

    fireEvent.click(screen.getByRole("button", { name: /Enqueue Test Job/i }));

    const pill = await screen.findByRole("button", {
      name: "AI Video Generation Queue",
    });
    expect(screen.getByText("Generating (1) · 60%")).toBeInTheDocument();

    fireEvent.click(pill);
    expect(screen.getByText("Spring Security Video")).toBeInTheDocument();
    expect(screen.getByText("Rendering video...")).toBeInTheDocument();

    await act(async () => {
      await vi.advanceTimersByTimeAsync(3200);
    });

    await waitFor(() => {
      expect(mockGetJobById).toHaveBeenCalledWith("job-video-1", "10", "20");
    });

    await waitFor(() => {
      expect(mockToastSuccess).toHaveBeenCalledWith(
        "Video ready: Spring Security Video",
        expect.objectContaining({
          action: expect.objectContaining({
            label: "Open AI Video Studio",
          }),
        }),
      );
    });

    expect(store.getState().notification.items).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          type: "VIDEO_GENERATION",
          severity: "SUCCESS",
          title: "AI Video Ready: Spring Security Video",
          actionUrl: "/ai-video-studio?courseId=10&lessonId=20",
        }),
      ]),
    );

    expect(screen.getByText("Ready (2m 15s)")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: /Open Studio/i }));
    expect(screen.getByTestId("current-location")).toHaveTextContent(
      "/ai-video-studio?courseId=10&lessonId=20",
    );
  });

  it("handles prompt video outline AWAITING_REVIEW with info toast and Outline Ready badge", async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });

    const reviewJob: LessonMediaJob = {
      id: "job-prompt-1",
      courseId: "10",
      lessonId: "21",
      step: "PROMPT_PLAN",
      stage: "AWAITING_REVIEW",
      status: "AWAITING_REVIEW",
      progressPercent: 15,
      statusMessage: "Outline ready for review",
      version: 1,
      voiceId: "en-US-Wavenet-F",
      topicPrompt: "Event Driven Architecture",
      objectives: "",
      slideDeck: [],
      slideAssets: [],
      transcript: [],
      updatedAt: new Date().toISOString(),
    };
    mockGetJobById.mockResolvedValue(reviewJob);

    const { store } = renderWidget([
      {
        jobId: "job-prompt-1",
        kind: "VIDEO",
        courseId: "10",
        lessonId: "21",
        lessonTitle: "Event Driven Architecture",
        step: "PROMPT_PLAN",
        status: "RUNNING",
        progressPercent: 10,
        statusMessage: "Outlining...",
      },
    ]);

    fireEvent.click(screen.getByRole("button", { name: /Enqueue Test Job/i }));

    await act(async () => {
      await vi.advanceTimersByTimeAsync(3200);
    });

    await waitFor(() => {
      expect(mockToastInfo).toHaveBeenCalledWith(
        "Video outline ready: Event Driven Architecture",
        expect.objectContaining({
          action: expect.objectContaining({
            label: "Review Outline",
          }),
        }),
      );
    });

    expect(screen.getByText("1 outline ready")).toBeInTheDocument();

    fireEvent.click(
      screen.getByRole("button", { name: "AI Video Generation Queue" }),
    );
    expect(screen.getByText("Outline Ready")).toBeInTheDocument();
    expect(store.getState().notification.items).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          type: "VIDEO_GENERATION",
          severity: "INFO",
          title: "AI Video Outline Ready: Event Driven Architecture",
          actionUrl: "/ai-video-studio?courseId=10&lessonId=21",
        }),
      ]),
    );
  });

  it("keeps simultaneous slide and video jobs separate and filters by kind inside popover", async () => {
    renderWidget([
      {
        jobId: "job-slide-same",
        kind: "SLIDE",
        courseId: "10",
        lessonId: "20",
        lessonTitle: "Lesson Slides",
        step: "SLIDE_GENERATION",
        status: "RUNNING",
        progressPercent: 30,
      },
      {
        jobId: "job-video-same",
        kind: "VIDEO",
        courseId: "10",
        lessonId: "20",
        lessonTitle: "Lesson Video",
        step: "VIDEO_COMPOSE",
        status: "RUNNING",
        progressPercent: 50,
      },
    ]);

    fireEvent.click(screen.getByRole("button", { name: /Enqueue Test Job/i }));

    const pill = await screen.findByRole("button", {
      name: "AI Media Generation Queue",
    });
    expect(screen.getByText("Generating (2) · 40%")).toBeInTheDocument();

    fireEvent.click(pill);

    expect(screen.getByText("Generating Media (0/2)")).toBeInTheDocument();
    expect(screen.getByText("Lesson Slides")).toBeInTheDocument();
    expect(screen.getByText("Lesson Video")).toBeInTheDocument();

    // Filter tabs work cleanly
    fireEvent.click(screen.getByRole("tab", { name: "Slides (1)" }));
    expect(screen.getByText("Lesson Slides")).toBeInTheDocument();
    expect(screen.queryByText("Lesson Video")).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole("tab", { name: "Videos (1)" }));
    expect(screen.getByText("Lesson Video")).toBeInTheDocument();
    expect(screen.queryByText("Lesson Slides")).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole("tab", { name: "All (2)" }));
    expect(screen.getByText("Lesson Slides")).toBeInTheDocument();
    expect(screen.getByText("Lesson Video")).toBeInTheDocument();
  });
});
