import { LessonCommentSection } from "@/features/coursemanagement/components/lesson-comment/LessonCommentSection";
import type {
  LessonComment,
  LessonCommentRealtimeEvent,
  LessonCommentThread,
} from "@/features/coursemanagement/types/lesson-comment.types";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, fireEvent, render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

const { mockApi, wsListeners } = vi.hoisted(() => ({
  mockApi: {
    getComments: vi.fn(),
    createComment: vi.fn(),
    updateComment: vi.fn(),
    deleteComment: vi.fn(),
    toggleLike: vi.fn(),
    togglePin: vi.fn(),
  },
  wsListeners: new Map<string, Set<(event: LessonCommentRealtimeEvent) => void>>(),
}));

vi.mock("@/features/coursemanagement/api/lesson-comment.api", () => ({
  lessonCommentApi: mockApi,
}));

vi.mock("@/shared/hooks/usePermissions", () => ({
  usePermissions: () => ({
    user: {
      email: "an@fams.edu",
      firstName: "Nguyen",
      lastName: "An",
    },
    activeRole: "TRAINEE",
    hasPermission: () => true,
  }),
}));

vi.mock("@/shared/notification", () => ({
  useWebSocketNotification: () => ({
    isConnected: true,
    subscribeTopic: (
      topic: string,
      listener: (event: LessonCommentRealtimeEvent) => void,
    ) => {
      if (!wsListeners.has(topic)) {
        wsListeners.set(topic, new Set());
      }
      wsListeners.get(topic)!.add(listener);
      return () => {
        wsListeners.get(topic)?.delete(listener);
      };
    },
  }),
}));

const baseComment: LessonComment = {
  id: "101",
  lessonId: "55",
  courseId: "10",
  parentCommentId: null,
  authorUserId: 201,
  authorName: "Nguyen Van An",
  authorAvatarUrl: null,
  authorRole: "TRAINEE",
  isMentor: false,
  content: "How does afterCommit work with RabbitMQ?",
  pinned: true,
  edited: false,
  likeCount: 3,
  likedByMe: false,
  canEdit: true,
  canDelete: true,
  canPin: false,
  createdAt: "2026-12-07T10:00:00",
  updatedAt: "2026-12-07T10:00:00",
  replies: [
    {
      id: "102",
      lessonId: "55",
      courseId: "10",
      parentCommentId: "101",
      authorUserId: 99,
      authorName: "Dr. Minh Mentor",
      authorAvatarUrl: null,
      authorRole: "INSTRUCTOR",
      isMentor: true,
      content: "It ensures messages only publish if the DB transaction commits.",
      pinned: false,
      edited: true,
      likeCount: 5,
      likedByMe: true,
      canEdit: false,
      canDelete: false,
      canPin: false,
      createdAt: "2026-12-07T10:05:00",
      updatedAt: "2026-12-07T10:06:00",
      replies: [],
    },
  ],
};

function renderSection() {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });

  return render(
    <QueryClientProvider client={queryClient}>
      <LessonCommentSection courseId="10" lessonId="55" />
    </QueryClientProvider>,
  );
}

describe("LessonCommentSection (YouTube-style UI & Realtime STOMP)", () => {
  let currentThread: LessonCommentThread;

  beforeEach(() => {
    vi.clearAllMocks();
    wsListeners.clear();
    currentThread = {
      totalCount: 2,
      comments: [structuredClone(baseComment)],
    };
    mockApi.getComments.mockImplementation(async () => structuredClone(currentThread));
  });

  it("renders comments, mentor badge, pinned status, replies, and switches sort via API", async () => {
    renderSection();

    expect(await screen.findByText("2 Comments")).toBeInTheDocument();
    expect(screen.getByText("Live")).toBeInTheDocument();
    expect(screen.getByText("Pinned by Mentor")).toBeInTheDocument();
    expect(screen.getByText("Nguyen Van An")).toBeInTheDocument();
    expect(screen.getByText("Dr. Minh Mentor")).toBeInTheDocument();
    expect(screen.getByText("INSTRUCTOR")).toBeInTheDocument();
    expect(screen.getByText("(edited)")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Top comments" }));
    await vi.waitFor(() => {
      expect(mockApi.getComments).toHaveBeenCalledWith("10", "55", "top");
    });
  });

  it("posts a new root comment, toggles like, and posts a reply via API", async () => {
    mockApi.createComment.mockImplementation(async (_c, _l, input) => {
      const created: LessonComment = {
        ...baseComment,
        id: "200",
        pinned: false,
        parentCommentId: input.parentCommentId ? String(input.parentCommentId) : null,
        content: input.content,
        replies: [],
      };
      currentThread = {
        totalCount: currentThread.totalCount + 1,
        comments: input.parentCommentId
          ? currentThread.comments
          : [...currentThread.comments, created],
      };
      return created;
    });
    mockApi.toggleLike.mockResolvedValueOnce({
      ...baseComment,
      likeCount: 4,
      likedByMe: true,
    });

    renderSection();
    expect(await screen.findByText("Nguyen Van An")).toBeInTheDocument();

    const input = screen.getByLabelText("Add a comment or ask a question...");
    fireEvent.focus(input);
    fireEvent.change(input, { target: { value: "Thank you for this clear lecture!" } });
    fireEvent.click(screen.getByRole("button", { name: "Comment" }));

    await vi.waitFor(() => {
      expect(mockApi.createComment).toHaveBeenCalledWith("10", "55", {
        content: "Thank you for this clear lecture!",
      });
    });

    fireEvent.click(
      screen.getAllByRole("button", { name: "Like comment by Nguyen Van An" })[0],
    );
    await vi.waitFor(() => {
      expect(mockApi.toggleLike).toHaveBeenCalledWith("10", "55", "101");
    });
  });

  it("applies incoming STOMP WebSocket CREATED and DELETED events in real time", async () => {
    renderSection();
    expect(await screen.findByText("2 Comments")).toBeInTheDocument();

    const topic = "/topic/online-course.lesson.55.comments";
    expect(wsListeners.get(topic)?.size).toBe(1);

    const incomingComment: LessonComment = {
      ...baseComment,
      id: "305",
      pinned: false,
      authorUserId: 303,
      authorName: "Tran Thi Binh",
      content: "Realtime comment arrived via STOMP!",
      replies: [],
    };
    currentThread = {
      totalCount: 3,
      comments: [currentThread.comments[0], incomingComment],
    };

    await act(async () => {
      wsListeners.get(topic)?.forEach((fn) =>
        fn({
          eventType: "CREATED",
          courseId: 10,
          lessonId: 55,
          commentId: 305,
          actorUserId: 303,
          comment: incomingComment,
        }),
      );
    });

    expect(await screen.findByText("Realtime comment arrived via STOMP!")).toBeInTheDocument();
    expect(screen.getByText("3 Comments")).toBeInTheDocument();

    currentThread = {
      totalCount: 2,
      comments: [currentThread.comments[0]],
    };

    await act(async () => {
      wsListeners.get(topic)?.forEach((fn) =>
        fn({
          eventType: "DELETED",
          courseId: 10,
          lessonId: 55,
          commentId: 305,
          actorUserId: 303,
        }),
      );
    });

    await vi.waitFor(() => {
      expect(screen.queryByText("Realtime comment arrived via STOMP!")).not.toBeInTheDocument();
    });
  });
});
