import { LessonNotesPanel } from "@/features/coursemanagement/components/online-course/LessonNotesPanel";
import type { LessonNote } from "@/features/coursemanagement/types/lesson-note.types";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

const { mockApi } = vi.hoisted(() => ({
  mockApi: {
    getLessonNotes: vi.fn(),
    getCourseNotes: vi.fn(),
    createNote: vi.fn(),
    updateNote: vi.fn(),
    deleteNote: vi.fn(),
  },
}));

vi.mock("@/features/coursemanagement/api/lesson-note.api", () => ({
  lessonNoteApi: mockApi,
}));

vi.mock("sonner", () => ({
  toast: {
    success: vi.fn(),
    error: vi.fn(),
  },
}));

const initialNotes: LessonNote[] = [
  {
    id: "101",
    courseId: "1",
    lessonId: "5",
    lessonTitle: "Microservices Walkthrough",
    timestampSeconds: 125,
    formattedTimestamp: "02:05",
    content: "Service discovery with Eureka",
    createdAt: "2026-12-07T08:00:00Z",
    updatedAt: "2026-12-07T08:00:00Z",
  },
  {
    id: "102",
    courseId: "1",
    lessonId: "5",
    lessonTitle: "Microservices Walkthrough",
    timestampSeconds: 540,
    formattedTimestamp: "09:00",
    content: "Key point about API Gateway JWT validation",
    createdAt: "2026-12-07T08:05:00Z",
    updatedAt: "2026-12-07T08:05:00Z",
  },
];

function renderPanel(props?: Partial<React.ComponentProps<typeof LessonNotesPanel>>) {
  const queryClient = new QueryClient({
    defaultOptions: {
      queries: { retry: false },
      mutations: { retry: false },
    },
  });
  const onSeekTo = vi.fn();

  const view = render(
    <QueryClientProvider client={queryClient}>
      <LessonNotesPanel
        courseId="1"
        lessonId="5"
        currentTimeSeconds={540}
        onSeekTo={onSeekTo}
        {...props}
      />
    </QueryClientProvider>,
  );

  return { ...view, onSeekTo, queryClient };
}

describe("LessonNotesPanel", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockApi.getLessonNotes.mockResolvedValue(initialNotes);
  });

  it("loads notes from API and seeks video to exact timestamp when clicked", async () => {
    const { onSeekTo } = renderPanel({ currentTimeSeconds: 0 });

    expect(
      await screen.findByText("Key point about API Gateway JWT validation"),
    ).toBeInTheDocument();
    expect(screen.getByText("09:00")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Jump to 09:00" }));
    expect(onSeekTo).toHaveBeenCalledWith(540);

    fireEvent.click(screen.getByText("Service discovery with Eureka"));
    expect(onSeekTo).toHaveBeenCalledWith(125);
  });

  it("locks timestamp when typing and saves a new note via API", async () => {
    const savedNote: LessonNote = {
      id: "103",
      courseId: "1",
      lessonId: "5",
      lessonTitle: "Microservices Walkthrough",
      timestampSeconds: 540,
      formattedTimestamp: "09:00",
      content: "Important RabbitMQ routing key rule",
      createdAt: "2026-12-07T08:10:00Z",
      updatedAt: "2026-12-07T08:10:00Z",
    };
    mockApi.createNote.mockResolvedValueOnce(savedNote);

    const { rerender, queryClient, onSeekTo } = renderPanel({ currentTimeSeconds: 540 });
    await screen.findByText("Service discovery with Eureka");

    const textarea = screen.getByPlaceholderText(/Write a note at 09:00/i);
    fireEvent.change(textarea, {
      target: { value: "Important RabbitMQ routing key rule" },
    });

    // Simulate video advancing to 09:20 while user is typing — timestamp stays locked at 09:00
    rerender(
      <QueryClientProvider client={queryClient}>
        <LessonNotesPanel
          courseId="1"
          lessonId="5"
          currentTimeSeconds={560}
          onSeekTo={onSeekTo}
        />
      </QueryClientProvider>,
    );

    fireEvent.click(screen.getByRole("button", { name: /Save note at 09:00/i }));

    await waitFor(() => {
      expect(mockApi.createNote).toHaveBeenCalledWith("1", "5", {
        timestampSeconds: 540,
        content: "Important RabbitMQ routing key rule",
      });
    });
  });

  it("supports inline editing, deleting, and switching sort order", async () => {
    mockApi.updateNote.mockResolvedValueOnce({
      ...initialNotes[1],
      content: "Updated gateway note",
    });
    mockApi.deleteNote.mockResolvedValueOnce(undefined);

    renderPanel({ currentTimeSeconds: 540 });
    await screen.findByText("Key point about API Gateway JWT validation");

    // Edit second note
    const editButtons = screen.getAllByRole("button", { name: "Edit note" });
    fireEvent.click(editButtons[1]);

    const editTextarea = screen.getByLabelText("Edit note content");
    fireEvent.change(editTextarea, { target: { value: "Updated gateway note" } });
    fireEvent.click(screen.getByRole("button", { name: /Save changes/i }));

    await waitFor(() => {
      expect(mockApi.updateNote).toHaveBeenCalledWith("1", "5", "102", {
        content: "Updated gateway note",
      });
    });

    // Delete first note with confirmation
    const deleteButtons = screen.getAllByRole("button", { name: "Delete note" });
    fireEvent.click(deleteButtons[0]);
    fireEvent.click(screen.getByRole("button", { name: "Delete" }));

    await waitFor(() => {
      expect(mockApi.deleteNote).toHaveBeenCalledWith("1", "5", "101");
    });

    // Switch sort to newest
    fireEvent.click(screen.getByRole("button", { name: "Newest" }));
    await waitFor(() => {
      expect(mockApi.getLessonNotes).toHaveBeenCalledWith("1", "5", "newest");
    });
  });
});
