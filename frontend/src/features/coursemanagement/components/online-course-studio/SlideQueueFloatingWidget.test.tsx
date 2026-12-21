import { SlideQueueFloatingWidget } from "@/features/coursemanagement/components/online-course-studio/SlideQueueFloatingWidget";
import {
  SlideGenerationQueueProvider,
  useSlideGenerationQueue,
} from "@/features/coursemanagement/context/SlideGenerationQueueContext";
import type { LessonMediaJob } from "@/features/coursemanagement/types/lesson-media.types";
import notificationReducer from "@/shared/notification/store/notificationSlice";
import { configureStore } from "@reduxjs/toolkit";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { Provider } from "react-redux";
import { MemoryRouter, Route, Routes, useLocation } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const { mockGetLessonJob, mockGetRecentSlideJobs, mockToastSuccess, mockToastError } =
  vi.hoisted(() => ({
    mockGetLessonJob: vi.fn(),
    mockGetRecentSlideJobs: vi.fn(),
    mockToastSuccess: vi.fn(),
    mockToastError: vi.fn(),
  }));

vi.mock("@/features/coursemanagement/api/lesson-media.api", () => ({
  shouldUseMockMediaAdapter: () => false,
  lessonMediaApi: {
    getLessonJob: mockGetLessonJob,
    getRecentSlideJobs: mockGetRecentSlideJobs,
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

function TriggerTrackButton() {
  const { trackJobs } = useSlideGenerationQueue();
  return (
    <button
      type="button"
      onClick={() =>
        trackJobs([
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
        ])
      }
    >
      Enqueue Test Job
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

function renderWidget() {
  const store = createTestStore();
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });

  const rendered = render(
    <Provider store={store}>
      <QueryClientProvider client={queryClient}>
        <MemoryRouter initialEntries={["/courses/10/builder"]}>
          <SlideGenerationQueueProvider>
            <TriggerTrackButton />
            <SlideQueueFloatingWidget />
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

describe("SlideQueueFloatingWidget & SlideGenerationQueueContext", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    window.localStorage.clear();
    mockGetRecentSlideJobs.mockResolvedValue([]);
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it("renders collapsible queue widget, polls job completion, dispatches notification with actionUrl, and navigates to AI Slide Studio", async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });

    const succeededJob: LessonMediaJob = {
      id: "job-slide-1",
      courseId: "10",
      lessonId: "20",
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
    mockGetLessonJob.mockResolvedValue(succeededJob);

    const { store } = renderWidget();

    // Enqueue job while on another page (/courses/10/builder)
    fireEvent.click(screen.getByRole("button", { name: /Enqueue Test Job/i }));

    expect(
      await screen.findByLabelText("AI Slide Generation Queue"),
    ).toBeInTheDocument();
    expect(screen.getByText("Spring Security Filters")).toBeInTheDocument();

    // Collapse & re-expand
    const collapseBtn = screen.getByRole("button", {
      name: /^Collapse slide queue$/i,
    });
    fireEvent.click(collapseBtn);
    expect(screen.queryByText("Spring Security Filters")).not.toBeInTheDocument();

    fireEvent.click(
      screen.getByRole("button", { name: /^Expand slide queue$/i }),
    );
    expect(screen.getByText("Spring Security Filters")).toBeInTheDocument();

    // Advance timer to trigger poll (3000ms)
    await act(async () => {
      await vi.advanceTimersByTimeAsync(3200);
    });

    await waitFor(() => {
      expect(mockGetLessonJob).toHaveBeenCalledWith("10", "20");
    });

    // Completion toast with Open AI Slide Studio action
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

    // Redux notification pushed with exact actionUrl
    const notifications = store.getState().notification.items;
    expect(notifications).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          title: "AI Slides Ready: Spring Security Filters",
          actionUrl: "/ai-slide-studio?courseId=10&lessonId=20",
        }),
      ]),
    );

    // Clicking the completed job button navigates directly to AI Slide Studio
    fireEvent.click(
      screen.getByRole("button", { name: /Open Studio/i }),
    );
    expect(screen.getByTestId("current-location")).toHaveTextContent(
      "/ai-slide-studio?courseId=10&lessonId=20",
    );
  });
});
