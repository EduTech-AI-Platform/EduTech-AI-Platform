import { DocxOutlineUploader } from "@/features/coursemanagement/components/online-course-studio/DocxOutlineUploader";
import type { LessonOutline } from "@/features/coursemanagement/types/slide-studio.types";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

const { mockOutline } = vi.hoisted(() => ({
  mockOutline: {
    id: "outline-1",
    courseId: 10,
    lessonId: 20,
    originalFilename: "angular-outline.docx",
    sizeBytes: 12000,
    documentTitle: "Angular Pipes & Directives",
    sections: [{ heading: "Pipes", level: 1, points: ["Built-in pipes"] }],
    extractedText: "Pipes\n- Built-in pipes",
    wordCount: 42,
    suggestedSlideCount: 5,
    createdAt: "2026-12-09T03:00:00Z",
  } as LessonOutline,
}));

vi.mock("@/features/coursemanagement/hooks/useSlideStudio", () => ({
  useLessonOutlinesQuery: () => ({ data: [mockOutline], isLoading: false }),
  useUploadDocxOutlineMutation: () => ({ isPending: false, mutateAsync: vi.fn() }),
  useDeleteLessonOutlineMutation: () => ({ isPending: false, mutateAsync: vi.fn() }),
}));

vi.mock("@/features/coursemanagement/api/lesson-media.api", () => ({
  shouldUseMockMediaAdapter: () => false,
}));

describe("DocxOutlineUploader", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("shows GUIDE_AND_RESEARCH and STRICT_DOCX radio options when an outline is selected", () => {
    const queryClient = new QueryClient();
    const onChangeOutlineMode = vi.fn();

    render(
      <QueryClientProvider client={queryClient}>
        <DocxOutlineUploader
          courseId="10"
          lessonId="20"
          selectedOutlineId="outline-1"
          outlineOverrideText=""
          outlineMode="GUIDE_AND_RESEARCH"
          onSelectOutline={vi.fn()}
          onChangeOverrideText={vi.fn()}
          onChangeOutlineMode={onChangeOutlineMode}
        />
      </QueryClientProvider>,
    );

    const researchRadio = screen.getByRole("radio", { name: /Gợi ý \+ AI Research thêm/i });
    const strictRadio = screen.getByRole("radio", { name: /Bám sát nội dung DOCX/i });

    expect(researchRadio).toHaveAttribute("aria-checked", "true");
    expect(strictRadio).toHaveAttribute("aria-checked", "false");

    fireEvent.click(strictRadio);
    expect(onChangeOutlineMode).toHaveBeenCalledWith("STRICT_DOCX");
  });
});
