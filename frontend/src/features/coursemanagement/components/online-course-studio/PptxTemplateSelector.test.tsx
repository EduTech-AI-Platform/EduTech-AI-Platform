import { PptxTemplateSelector } from "@/features/coursemanagement/components/online-course-studio/PptxTemplateSelector";
import type { SlideTemplate } from "@/features/coursemanagement/types/slide-studio.types";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen, waitFor } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

const { mockSlideStudioApi } = vi.hoisted(() => ({
  mockSlideStudioApi: {
    listTemplates: vi.fn(),
    uploadTemplate: vi.fn(),
    deleteTemplate: vi.fn(),
    fetchTemplateLayoutPreview: vi.fn().mockResolvedValue(new Blob(["png"], { type: "image/png" })),
  },
}));

vi.mock("@/features/coursemanagement/api/slide-studio.api", () => ({
  slideStudioApi: mockSlideStudioApi,
}));

vi.mock("@/features/coursemanagement/api/lesson-media.api", () => ({
  shouldUseMockMediaAdapter: () => false,
}));

const sampleTemplate: SlideTemplate = {
  id: "tpl-1",
  courseId: 10,
  name: "Modern Gradient Deck",
  originalFilename: "modern.pptx",
  sizeBytes: 12000,
  pageWidth: 1280,
  pageHeight: 720,
  themePalette: {
    backgroundColor: "#0F172A",
    accentColor: "#38BDF8",
    titleColor: "#F8FAFC",
    subtitleColor: "#CBD5E1",
    bodyColor: "#E2E8F0",
    fontFamily: "DejaVu Sans",
  },
  layouts: [
    {
      key: "SLIDE_COVER",
      name: "Template Cover",
      layoutType: "TITLE",
      placeholders: ["TITLE", "SUBTITLE"],
      hasTitle: true,
      hasSubtitle: true,
      hasBody: false,
      bodyPlaceholderCount: 0,
      recommendedRole: "COVER",
      backgroundType: "GRADIENT",
    },
    {
      key: "SLIDE_TPL_2",
      name: "Photo Section",
      layoutType: "TITLE_AND_CONTENT",
      placeholders: ["TITLE", "BODY"],
      hasTitle: true,
      hasSubtitle: false,
      hasBody: true,
      bodyPlaceholderCount: 1,
      recommendedRole: "SECTION",
      backgroundType: "PICTURE",
    },
  ],
  createdAt: "2026-12-22T00:00:00Z",
};

describe("PptxTemplateSelector", () => {
  it("displays extracted background thumbnails with backgroundType and role badges for the selected template", async () => {
    vi.stubGlobal("URL", {
      ...URL,
      createObjectURL: vi.fn(() => "blob:mock-preview"),
      revokeObjectURL: vi.fn(),
    });
    mockSlideStudioApi.listTemplates.mockResolvedValue([sampleTemplate]);
    const queryClient = new QueryClient({
      defaultOptions: { queries: { retry: false } },
    });

    render(
      <QueryClientProvider client={queryClient}>
        <PptxTemplateSelector
          courseId="10"
          selectedTemplateId="tpl-1"
          onSelectTemplate={vi.fn()}
        />
      </QueryClientProvider>,
    );

    expect(await screen.findByText("Extracted Backgrounds (2)")).toBeInTheDocument();
    expect(screen.getByText("Template Cover")).toBeInTheDocument();
    expect(screen.getByText("Photo Section")).toBeInTheDocument();
    expect(screen.getByText("Gradient")).toBeInTheDocument();
    expect(screen.getByText("Image")).toBeInTheDocument();
    expect(screen.getByText("COVER")).toBeInTheDocument();
    expect(screen.getByText("SECTION")).toBeInTheDocument();

    await waitFor(() => {
      expect(mockSlideStudioApi.fetchTemplateLayoutPreview).toHaveBeenCalledWith("tpl-1", "SLIDE_COVER");
      expect(mockSlideStudioApi.fetchTemplateLayoutPreview).toHaveBeenCalledWith("tpl-1", "SLIDE_TPL_2");
    });
  });
});
