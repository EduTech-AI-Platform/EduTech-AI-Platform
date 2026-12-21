import { lessonMediaApi } from "@/features/coursemanagement/api/lesson-media.api";
import { slideStudioApi } from "@/features/coursemanagement/api/slide-studio.api";
import { BatchSlideGeneratorDialog } from "@/features/coursemanagement/components/online-course-studio/BatchSlideGeneratorDialog";
import type { OnlineModule } from "@/features/coursemanagement/types/online-course.types";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";

const SAMPLE_MODULES: OnlineModule[] = [
  {
    id: "mod-1",
    title: "Module 1: Core Concepts",
    description: "Foundations",
    order: 1,
    lessons: [
      {
        id: "101",
        title: "Architecture Overview",
        type: "SLIDE",
        durationMinutes: 10,
        order: 1,
        summary: "Understand service boundaries",
      },
      {
        id: "102",
        title: "Demo Walkthrough Video",
        type: "VIDEO",
        durationMinutes: 12,
        order: 2,
        summary: "Live coding video",
      },
      {
        id: "103",
        title: "Data Flow & Contracts",
        type: "SLIDE",
        durationMinutes: 14,
        order: 3,
        summary: "Design clean APIs",
      },
      {
        id: "104",
        title: "Module Quiz",
        type: "QUIZ",
        durationMinutes: 5,
        order: 4,
      },
    ],
  },
];

describe("BatchSlideGeneratorDialog", () => {
  beforeEach(() => {
    localStorage.clear();
    vi.restoreAllMocks();
  });

  it("filters to SLIDE lessons only, links to Slide Studio, and enqueues batch generation", async () => {
    const batchSpy = vi
      .spyOn(lessonMediaApi, "generateSlidesBatch")
      .mockResolvedValue({
        courseId: "42",
        totalRequested: 2,
        queuedCount: 2,
        skippedActiveCount: 0,
        jobs: [],
      });

    const queryClient = new QueryClient({
      defaultOptions: { queries: { retry: false } },
    });

    render(
      <QueryClientProvider client={queryClient}>
        <MemoryRouter>
          <BatchSlideGeneratorDialog
            open={true}
            onOpenChange={() => {}}
            courseId="42"
            modules={SAMPLE_MODULES}
            jobsByLessonId={{}}
          />
        </MemoryRouter>
      </QueryClientProvider>,
    );

    expect(screen.getByText("Architecture Overview")).toBeInTheDocument();
    expect(screen.getByText("Data Flow & Contracts")).toBeInTheDocument();
    expect(screen.queryByText("Demo Walkthrough Video")).not.toBeInTheDocument();
    expect(screen.queryByText("Module Quiz")).not.toBeInTheDocument();

    const studioLinks = screen.getAllByRole("link", { name: /Slide Studio/i });
    expect(studioLinks).toHaveLength(2);
    expect(studioLinks[0]).toHaveAttribute(
      "href",
      "/ai-slide-studio?courseId=42&lessonId=101",
    );

    fireEvent.change(screen.getByLabelText(/Shared Custom AI Prompt/i), {
      target: { value: "Ngôn ngữ Tiếng Việt" },
    });

    fireEvent.click(
      screen.getByRole("button", { name: /Generate Slides for 2 Lessons/i }),
    );

    await waitFor(() => {
      expect(batchSpy).toHaveBeenCalledTimes(1);
    });

    expect(batchSpy).toHaveBeenCalledWith(
      expect.objectContaining({
        courseId: "42",
        customPrompt: "Ngôn ngữ Tiếng Việt",
        lessons: [
          expect.objectContaining({
            lessonId: "101",
            topicPrompt: "Architecture Overview",
            objectives: "Module 1: Core Concepts: Understand service boundaries",
          }),
          expect.objectContaining({
            lessonId: "103",
            topicPrompt: "Data Flow & Contracts",
            objectives: "Module 1: Core Concepts: Design clean APIs",
          }),
        ],
      }),
    );
  });

  it("supports shared course .docx fallback and dedicated per-lesson .docx override", async () => {
    const uploadSpy = vi
      .spyOn(slideStudioApi, "uploadDocxOutline")
      .mockImplementation(async (file, _courseId, lessonId) => ({
        id: lessonId ? `outline-${lessonId}` : "outline-shared",
        courseId: 42,
        lessonId: lessonId ? Number(lessonId) : null,
        originalFilename: file.name,
        sizeBytes: file.size,
        documentTitle: file.name,
        sections: [],
        extractedText: "Sample content",
        wordCount: 120,
        suggestedSlideCount: 8,
        createdAt: new Date().toISOString(),
      }));

    const batchSpy = vi
      .spyOn(lessonMediaApi, "generateSlidesBatch")
      .mockResolvedValue({
        courseId: "42",
        totalRequested: 2,
        queuedCount: 2,
        skippedActiveCount: 0,
        jobs: [],
      });

    const queryClient = new QueryClient({
      defaultOptions: { queries: { retry: false } },
    });

    render(
      <QueryClientProvider client={queryClient}>
        <MemoryRouter>
          <BatchSlideGeneratorDialog
            open={true}
            onOpenChange={() => {}}
            courseId="42"
            modules={SAMPLE_MODULES}
            jobsByLessonId={{}}
          />
        </MemoryRouter>
      </QueryClientProvider>,
    );

    const sharedFileInput = screen.getByLabelText(
      "Upload shared course .docx file",
    ) as HTMLInputElement;
    const sharedFile = new File(["course doc"], "course-syllabus.docx", {
      type: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
    });
    fireEvent.change(sharedFileInput, { target: { files: [sharedFile] } });

    await waitFor(() => {
      expect(uploadSpy).toHaveBeenCalledWith(sharedFile, "42", undefined);
    });
    expect(await screen.findAllByText("Course .docx")).toHaveLength(2);

    // Override lesson 101 with a dedicated .docx file and verify user's 12-slide count is preserved
    const slideCountInputs = screen.getAllByRole("spinbutton");
    fireEvent.change(slideCountInputs[1], { target: { value: "12" } });
    expect(slideCountInputs[1]).toHaveValue(12);

    const lessonDocxButtons = screen.getAllByRole("button", { name: ".docx" });
    fireEvent.click(lessonDocxButtons[0]);

    const lessonFileInput = screen.getByLabelText(
      "Upload lesson .docx file",
    ) as HTMLInputElement;
    const lessonFile = new File(["lesson 101 doc"], "architecture-notes.docx", {
      type: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
    });
    fireEvent.change(lessonFileInput, { target: { files: [lessonFile] } });

    await waitFor(() => {
      expect(uploadSpy).toHaveBeenCalledWith(lessonFile, "42", "101");
    });
    expect(await screen.findByText("architecture-notes.docx")).toBeInTheDocument();
    expect(screen.getAllByText("Course .docx")).toHaveLength(1);
    expect(screen.getAllByRole("spinbutton")[1]).toHaveValue(12);

    // Switch DOCX Mode to STRICT_DOCX and submit
    fireEvent.change(screen.getByLabelText("DOCX Mode"), {
      target: { value: "STRICT_DOCX" },
    });

    fireEvent.click(
      screen.getByRole("button", { name: /Generate Slides for 2 Lessons/i }),
    );

    await waitFor(() => {
      expect(batchSpy).toHaveBeenCalledWith(
        expect.objectContaining({
          courseId: "42",
          sharedOutlineId: "outline-shared",
          outlineMode: "STRICT_DOCX",
          lessons: [
            expect.objectContaining({
              lessonId: "101",
              outlineId: "outline-101",
              slideCount: 12,
            }),
            expect.not.objectContaining({
              outlineId: expect.anything(),
            }),
          ],
        }),
      );
    });
  });
});
