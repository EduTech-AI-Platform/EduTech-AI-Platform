import { SlideReviewCanvasEditor } from "@/features/coursemanagement/components/online-course-studio/SlideReviewCanvasEditor";
import type { DeckReview } from "@/features/coursemanagement/types/slide-studio.types";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

const { mockApi } = vi.hoisted(() => ({
  mockApi: {
    getDeckReview: vi.fn(),
    patchSlide: vi.fn(),
    bulkPatchSlides: vi.fn(),
    addSlide: vi.fn(),
    deleteSlide: vi.fn(),
    bulkDeleteSlides: vi.fn(),
    reorderSlides: vi.fn(),
    regenerateSlide: vi.fn(),
    regenerateSlideVisual: vi.fn(),
    deleteSlideVisual: vi.fn(),
    reviewDeck: vi.fn(),
    fetchTemplateLayoutPreview: vi.fn().mockResolvedValue(new Blob()),
    fetchSlideImage: vi.fn().mockResolvedValue(new Blob()),
    fetchSlideVisual: vi.fn().mockResolvedValue(new Blob(["png"], { type: "image/png" })),
  },
}));

vi.mock("@/features/coursemanagement/api/slide-studio.api", () => ({
  slideStudioApi: mockApi,
}));

vi.mock("sonner", () => ({
  toast: {
    success: vi.fn(),
    error: vi.fn(),
  },
}));

const sampleReview: DeckReview = {
  deckId: "deck-1",
  courseId: 10,
  lessonId: 20,
  title: "Spring Security Architecture",
  activeVersion: 1,
  reviewStatus: "DRAFT",
  pptxFilename: "spring-security-v1.pptx",
  pptxSizeBytes: 24000,
  templateId: "tpl-1",
  template: {
    id: "tpl-1",
    courseId: 10,
    name: "Corporate Dark Theme",
    originalFilename: "corporate.pptx",
    sizeBytes: 120000,
    pageWidth: 1280,
    pageHeight: 720,
    layouts: [
      {
        key: "TITLE",
        name: "Title Slide",
        layoutType: "TITLE",
        placeholders: ["TITLE", "SUBTITLE"],
        hasTitle: true,
        hasSubtitle: true,
        hasBody: false,
        bodyPlaceholderCount: 0,
      },
      {
        key: "TWO_CONTENT",
        name: "Two Content",
        layoutType: "TWO_CONTENT",
        placeholders: ["TITLE", "BODY"],
        hasTitle: true,
        hasSubtitle: false,
        hasBody: true,
        bodyPlaceholderCount: 2,
      },
    ],
    themePalette: {
      backgroundColor: "#0F172A",
      accentColor: "#38BDF8",
      titleColor: "#F8FAFC",
      subtitleColor: "#94A3B8",
      bodyColor: "#E2E8F0",
      fontFamily: "DejaVu Sans",
    },
    createdAt: "2026-12-08T04:00:00Z",
  },
  slides: [
    {
      id: "slide-1",
      order: 1,
      version: 1,
      title: "FilterChainProxy Overview",
      subtitle: "How requests enter Spring Security",
      bullets: ["Intercepts incoming requests", "Delegates to SecurityFilterChain"],
      narrationScript: "Spring Security filters every incoming request.",
      visualHint: "Filter chain diagram",
      layoutKey: "TITLE",
      style: null,
      imageReady: false,
      overflowCheckPassed: false,
      audioReady: false,
    },
    {
      id: "slide-2",
      order: 2,
      version: 1,
      title: "JWT Validation",
      subtitle: "Stateless RS256",
      bullets: ["Fetches JWKS from user-service", "Extracts claims into CurrentActor"],
      narrationScript: "Resource servers verify JWT tokens using JWKS.",
      visualHint: "JWT flow",
      layoutKey: "TWO_CONTENT",
      style: null,
      imageReady: false,
      overflowCheckPassed: false,
      audioReady: false,
    },
  ],
  updatedAt: "2026-12-08T04:00:00Z",
};

function renderEditor() {
  const queryClient = new QueryClient({
    defaultOptions: {
      queries: { retry: false },
      mutations: { retry: false },
    },
  });
  return render(
    <QueryClientProvider client={queryClient}>
      <SlideReviewCanvasEditor deckId="deck-1" courseId="10" lessonId="20" />
    </QueryClientProvider>,
  );
}

describe("SlideReviewCanvasEditor", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockApi.getDeckReview.mockResolvedValue(sampleReview);
  });

  it("renders canvas with template theme and saves direct inline edits via PATCH API", async () => {
    mockApi.patchSlide.mockResolvedValueOnce({
      ...sampleReview,
      activeVersion: 2,
    });

    renderEditor();

    const titleInput = (await screen.findByLabelText("Direct slide title")) as HTMLInputElement;
    expect(titleInput.value).toBe("FilterChainProxy Overview");
    expect(screen.getByText(/Template: Corporate Dark Theme/i)).toBeInTheDocument();

    fireEvent.change(titleInput, { target: { value: "Updated Security Overview" } });
    fireEvent.change(screen.getByLabelText("Slide layout"), {
      target: { value: "TWO_CONTENT" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Align center" }));

    fireEvent.click(screen.getByRole("button", { name: /Save Slide/i }));

    await waitFor(() => {
      expect(mockApi.patchSlide).toHaveBeenCalledWith("deck-1", "slide-1", {
        expectedVersion: 1,
        title: "Updated Security Overview",
        subtitle: "How requests enter Spring Security",
        bullets: ["Intercepts incoming requests", "Delegates to SecurityFilterChain"],
        narrationScript: "Spring Security filters every incoming request.",
        visualHint: "Filter chain diagram",
        layoutKey: "TWO_CONTENT",
        style: { textAlign: "CENTER" },
      });
    });
  });

  it("supports AI slide revision, slide addition, reordering, deletion, and deck approval", async () => {
    mockApi.regenerateSlide.mockResolvedValueOnce({ ...sampleReview, activeVersion: 2 });
    mockApi.addSlide.mockResolvedValueOnce({ ...sampleReview, activeVersion: 2 });
    mockApi.reorderSlides.mockResolvedValueOnce({ ...sampleReview, activeVersion: 2 });
    mockApi.deleteSlide.mockResolvedValueOnce({ ...sampleReview, activeVersion: 2 });
    mockApi.reviewDeck.mockResolvedValueOnce({ ...sampleReview, reviewStatus: "APPROVED" });

    renderEditor();
    await screen.findByLabelText("Direct slide title");

    // AI Revise
    fireEvent.click(screen.getByRole("button", { name: /AI Revise/i }));
    fireEvent.change(screen.getByLabelText("AI slide revision instruction"), {
      target: { value: "Shorten to 2 bullets" },
    });
    fireEvent.click(screen.getByRole("button", { name: /Apply AI Revision/i }));
    await waitFor(() => {
      expect(mockApi.regenerateSlide).toHaveBeenCalledWith("deck-1", "slide-1", {
        expectedVersion: 1,
        instruction: "Shorten to 2 bullets",
      });
    });

    // Add slide
    fireEvent.click(screen.getByRole("button", { name: /Add Slide/i }));
    await waitFor(() => {
      expect(mockApi.addSlide).toHaveBeenCalledWith(
        "deck-1",
        expect.objectContaining({ expectedVersion: 2, insertAtIndex: 1 }),
      );
    });

    // Reorder slide 1 down
    fireEvent.click(screen.getByRole("button", { name: "Move slide 1 down" }));
    await waitFor(() => {
      expect(mockApi.reorderSlides).toHaveBeenCalledWith("deck-1", {
        expectedVersion: 2,
        slideIds: ["slide-2", "slide-1"],
      });
    });

    // Delete slide 2
    fireEvent.click(screen.getByRole("button", { name: "Delete slide 2" }));
    await waitFor(() => {
      expect(mockApi.deleteSlide).toHaveBeenCalledWith("deck-1", "slide-2", 2);
    });

    // Approve deck
    fireEvent.change(screen.getByLabelText("Deck review note"), {
      target: { value: "Ready for TTS" },
    });
    fireEvent.click(screen.getByRole("button", { name: /Approve Deck/i }));
    await waitFor(() => {
      expect(mockApi.reviewDeck).toHaveBeenCalledWith("deck-1", {
        status: "APPROVED",
        reviewNote: "Ready for TTS",
      });
    });
  });

  it("supports PowerPoint-style ArrowDown/ArrowUp keyboard navigation without hijacking text inputs", async () => {
    renderEditor();
    const titleInput = (await screen.findByLabelText("Direct slide title")) as HTMLInputElement;
    expect(titleInput.value).toBe("FilterChainProxy Overview");

    // ArrowDown on window switches to Slide 2
    fireEvent.keyDown(window, { key: "ArrowDown" });
    await waitFor(() => {
      expect((screen.getByLabelText("Direct slide title") as HTMLInputElement).value).toBe(
        "JWT Validation",
      );
    });

    // ArrowUp inside input must NOT switch back to Slide 1
    fireEvent.keyDown(screen.getByLabelText("Direct slide title"), { key: "ArrowUp" });
    expect((screen.getByLabelText("Direct slide title") as HTMLInputElement).value).toBe(
      "JWT Validation",
    );

    // ArrowUp on window switches back to Slide 1
    fireEvent.keyDown(window, { key: "ArrowUp" });
    await waitFor(() => {
      expect((screen.getByLabelText("Direct slide title") as HTMLInputElement).value).toBe(
        "FilterChainProxy Overview",
      );
    });
  });

  it("renders rich visual archetypes, allows switching visual style, editing takeaway, and removing visual", async () => {
    const richReview: DeckReview = {
      ...sampleReview,
      slides: [
        sampleReview.slides[0],
        {
          ...sampleReview.slides[1],
          visualMode: "TOP_CARDS_BOTTOM_PIPELINE",
          keyTakeaway: "Pipes keep templates declarative and clean.",
          visualImageUrl: "/api/v1/lesson-media/slides/slide-2/visual",
        },
      ],
    };
    mockApi.getDeckReview.mockResolvedValue(richReview);
    mockApi.patchSlide.mockResolvedValueOnce({ ...richReview, activeVersion: 2 });
    mockApi.deleteSlideVisual.mockResolvedValueOnce({
      ...richReview,
      activeVersion: 3,
      slides: [richReview.slides[0], { ...richReview.slides[1], visualImageUrl: null }],
    });

    const origCreateObjectUrl = URL.createObjectURL;
    const origRevokeObjectUrl = URL.revokeObjectURL;
    URL.createObjectURL = vi.fn(() => "blob:mock-visual");
    URL.revokeObjectURL = vi.fn();

    try {
      const { unmount } = renderEditor();
      await screen.findByLabelText("Direct slide title");

      // Navigate to slide 2 (TOP_CARDS_BOTTOM_PIPELINE)
      fireEvent.click(screen.getByText("JWT Validation"));

      expect(
        await screen.findByTestId("rich-layout-top-cards-bottom-pipeline"),
      ).toBeInTheDocument();

      // Switch visual style to PROCESS_TIMELINE and verify timeline layout + takeaway banner
      fireEvent.change(screen.getByLabelText("Slide visual style"), {
        target: { value: "PROCESS_TIMELINE" },
      });
      expect(screen.getByTestId("rich-layout-process-timeline")).toBeInTheDocument();

      const takeawayInput = screen.getByLabelText("Slide key takeaway") as HTMLTextAreaElement;
      expect(takeawayInput.value).toBe("Pipes keep templates declarative and clean.");
      fireEvent.change(takeawayInput, {
        target: { value: "Updated takeaway for timeline" },
      });

      fireEvent.click(screen.getByRole("button", { name: /Save Slide/i }));
      await waitFor(() => {
        expect(mockApi.patchSlide).toHaveBeenCalledWith(
          "deck-1",
          "slide-2",
          expect.objectContaining({
            visualMode: "PROCESS_TIMELINE",
            keyTakeaway: "Updated takeaway for timeline",
          }),
        );
      });

      // Remove visual button calls DELETE visual API
      fireEvent.click(screen.getByRole("button", { name: /Remove Visual/i }));
      await waitFor(() => {
        expect(mockApi.deleteSlideVisual).toHaveBeenCalledWith("deck-1", "slide-2", 2);
      });
      unmount();
    } finally {
      URL.createObjectURL = origCreateObjectUrl;
      URL.revokeObjectURL = origRevokeObjectUrl;
    }
  });

  it("renders AI Scene Graph elements (STAT_TILE, TABLE, CALLOUT) and saves inline edits to layoutSpec", async () => {
    const sceneReview: DeckReview = {
      ...sampleReview,
      slides: [
        sampleReview.slides[0],
        {
          ...sampleReview.slides[1],
          layoutSpec: {
            layoutRationale: "KPI stat + comparison table + takeaway callout",
            elements: [
              {
                id: "stat-1",
                kind: "STAT_TILE",
                x: 0,
                y: 0,
                w: 30,
                h: 25,
                metric: "99.9%",
                heading: "Uptime",
                body: "Target SLA",
              },
              {
                id: "tbl-1",
                kind: "TABLE",
                x: 34,
                y: 0,
                w: 66,
                h: 72,
                headers: ["Pattern", "Benefit"],
                rows: [["RS256", "Asymmetric verification"]],
              },
              {
                id: "callout-1",
                kind: "CALLOUT",
                x: 0,
                y: 80,
                w: 100,
                h: 20,
                heading: "Key Rule",
                body: "Rotate JWKS keys regularly.",
              },
            ],
          },
        },
      ],
    };
    mockApi.getDeckReview.mockResolvedValue(sceneReview);
    mockApi.patchSlide.mockResolvedValueOnce({ ...sceneReview, activeVersion: 2 });

    const { unmount } = renderEditor();
    await screen.findByLabelText("Direct slide title");

    fireEvent.click(screen.getByText("JWT Validation"));
    expect(await screen.findByTestId("scene-graph-canvas")).toBeInTheDocument();

    const statMetricInput = screen.getByLabelText("Scene stat stat-1 metric") as HTMLTextAreaElement;
    expect(statMetricInput.value).toBe("99.9%");
    fireEvent.change(statMetricInput, { target: { value: "99.99%" } });

    const tableBox = screen.getByTestId("scene-el-tbl-1");
    expect(tableBox).toHaveClass("overflow-hidden");
    expect(tableBox).not.toHaveClass("overflow-auto");
    expect(tableBox).not.toHaveClass("overflow-y-auto");

    const cellInput = screen.getByLabelText("Table tbl-1 row 1 col 2") as HTMLTextAreaElement;
    expect(cellInput.tagName).toBe("TEXTAREA");
    fireEvent.change(cellInput, { target: { value: "Zero shared secret" } });

    fireEvent.click(screen.getByRole("button", { name: /Save Slide/i }));
    await waitFor(() => {
      expect(mockApi.patchSlide).toHaveBeenCalledWith(
        "deck-1",
        "slide-2",
        expect.objectContaining({
          layoutSpec: expect.objectContaining({
            elements: expect.arrayContaining([
              expect.objectContaining({ id: "stat-1", metric: "99.99%" }),
              expect.objectContaining({
                id: "tbl-1",
                rows: [["RS256", "Zero shared secret"]],
              }),
            ]),
          }),
        }),
      );
    });
    unmount();
  });

  it("normalizes non-numeric CARD badges (Top, Mid, Base) into sequential 1, 2, 3 numbers", async () => {
    const badgeReview: DeckReview = {
      ...sampleReview,
      slides: [
        sampleReview.slides[0],
        {
          ...sampleReview.slides[1],
          layoutSpec: {
            layoutRationale: "Layered architecture cards",
            elements: [
              {
                id: "card-1",
                kind: "CARD",
                x: 0,
                y: 0,
                w: 45,
                h: 28,
                badge: "Top",
                heading: "App Layer",
                body: "Application binaries.",
              },
              {
                id: "card-2",
                kind: "CARD",
                x: 0,
                y: 34,
                w: 45,
                h: 28,
                badge: "Mid",
                heading: "Dependency Layer",
                body: "Language runtimes.",
              },
              {
                id: "card-3",
                kind: "CARD",
                x: 0,
                y: 68,
                w: 45,
                h: 28,
                badge: "Base",
                heading: "Kernel Layer",
                body: "Minimal Linux.",
              },
            ],
          },
        },
      ],
    };
    mockApi.getDeckReview.mockResolvedValue(badgeReview);

    renderEditor();
    await screen.findByLabelText("Direct slide title");
    fireEvent.click(screen.getByText("JWT Validation"));
    expect(await screen.findByTestId("scene-el-card-1")).toHaveTextContent("1");
    expect(screen.getByTestId("scene-el-card-2")).toHaveTextContent("2");
    expect(screen.getByTestId("scene-el-card-3")).toHaveTextContent("3");
    expect(screen.getByTestId("scene-el-card-1")).not.toHaveTextContent("Top");
    expect(screen.getByTestId("scene-el-card-2")).not.toHaveTextContent("Mid");
    expect(screen.getByTestId("scene-el-card-3")).not.toHaveTextContent("Base");
  });

  it("inserts a slide between two slides via the inline hover-between button and selects it", async () => {
    const newSlide = {
      id: "s-inserted",
      orderIndex: 1,
      title: "Inserted Middleware Slide",
      subtitle: "",
      bullets: ["Point 1"],
      narration: "Inserted narration.",
      layoutType: "TITLE_AND_BODY",
      visualMode: "CLASSIC" as const,
      slideVisualStatus: "NONE" as const,
      slideVisualAspect: "16:9" as const,
      durationSeconds: 30,
      hasVisual: false,
      editCount: 0,
    };
    mockApi.addSlide.mockResolvedValue({
      ...sampleReview,
      slides: [
        sampleReview.slides[0],
        newSlide,
        { ...sampleReview.slides[1], orderIndex: 2 },
      ],
    });

    renderEditor();
    await screen.findByLabelText("Direct slide title");

    const betweenBtn = screen.getByRole("button", {
      name: "Insert slide between 1 and 2",
    });
    fireEvent.click(betweenBtn);

    await waitFor(() => {
      expect(mockApi.addSlide).toHaveBeenCalledWith(
        "deck-1",
        expect.objectContaining({ insertAtIndex: 1 }),
      );
    });

    await waitFor(() => {
      expect(screen.getByLabelText("Direct slide title")).toHaveValue(
        "Inserted Middleware Slide",
      );
    });
  });

  it("inserts immediately after the active slide when clicking Add Slide and selects the new slide", async () => {
    const appendedSlide = {
      id: "s-after-2",
      orderIndex: 2,
      title: "After Slide 2",
      subtitle: "",
      bullets: ["Step A"],
      narration: "After 2 narration.",
      layoutType: "TITLE_AND_BODY",
      visualMode: "CLASSIC" as const,
      slideVisualStatus: "NONE" as const,
      slideVisualAspect: "16:9" as const,
      durationSeconds: 30,
      hasVisual: false,
      editCount: 0,
    };
    mockApi.addSlide.mockResolvedValue({
      ...sampleReview,
      slides: [...sampleReview.slides, appendedSlide],
    });

    renderEditor();
    await screen.findByLabelText("Direct slide title");

    // Select Slide 2 ("JWT Validation")
    fireEvent.click(screen.getByText("JWT Validation"));
    expect(screen.getByLabelText("Direct slide title")).toHaveValue("JWT Validation");

    fireEvent.click(screen.getByRole("button", { name: /^Add Slide$/i }));

    await waitFor(() => {
      expect(mockApi.addSlide).toHaveBeenCalledWith(
        "deck-1",
        expect.objectContaining({ insertAtIndex: 2 }),
      );
    });

    await waitFor(() => {
      expect(screen.getByLabelText("Direct slide title")).toHaveValue("After Slide 2");
    });
  });

  it("switches a scene-graph slide to every visual style preset immediately and passes clearLayoutSpec on save", async () => {
    const sceneReview: DeckReview = {
      ...sampleReview,
      slides: [
        sampleReview.slides[0],
        {
          ...sampleReview.slides[1],
          layoutSpec: {
            layoutRationale: "AI grid",
            elements: [
              {
                id: "card-1",
                kind: "CARD",
                x: 0,
                y: 0,
                w: 45,
                h: 40,
                badge: "1",
                heading: "Original Card",
                body: "AI layout body.",
              },
              {
                id: "callout-1",
                kind: "CALLOUT",
                x: 0,
                y: 80,
                w: 96,
                h: 16,
                heading: "Key Takeaway",
                body: "Remember this principle.",
              },
            ],
          },
        },
      ],
    };
    mockApi.getDeckReview.mockResolvedValue(sceneReview);
    mockApi.patchSlide.mockResolvedValue(sceneReview);

    renderEditor();
    await screen.findByLabelText("Direct slide title");
    fireEvent.click(screen.getByText("JWT Validation"));
    await screen.findByTestId("scene-el-card-1");

    const visualSelect = screen.getByLabelText("Slide visual style");
    expect(visualSelect).toHaveValue("");

    const modes = [
      "PROCESS_TIMELINE",
      "COMPARISON_CARDS",
      "TOP_CARDS_BOTTOM_PIPELINE",
      "SPLIT_CARDS_CODE",
      "BENTO_GRID_CARDS",
      "CLASSIC",
    ] as const;

    for (const mode of modes) {
      fireEvent.change(visualSelect, { target: { value: mode } });
      expect(visualSelect).toHaveValue(mode);
      expect(screen.queryByTestId("scene-el-card-1")).not.toBeInTheDocument();
    }

    // Switching back to AI Free-Form Layout restores scene graph canvas
    fireEvent.change(visualSelect, { target: { value: "" } });
    expect(await screen.findByTestId("scene-el-card-1")).toBeInTheDocument();

    // Switch back to PROCESS_TIMELINE and save -> must send clearLayoutSpec: true
    fireEvent.change(visualSelect, { target: { value: "PROCESS_TIMELINE" } });
    fireEvent.click(screen.getByRole("button", { name: /^Save Slide$/i }));

    await waitFor(() => {
      expect(mockApi.patchSlide).toHaveBeenCalledWith(
        "deck-1",
        "slide-2",
        expect.objectContaining({
          visualMode: "PROCESS_TIMELINE",
          clearLayoutSpec: true,
        }),
      );
    });
  });

  it("changes slide font family and saves fontFamily on the slide", async () => {
    renderEditor();
    await screen.findByLabelText("Direct slide title");

    const fontSelect = screen.getByLabelText("Slide font family");
    fireEvent.change(fontSelect, { target: { value: "Arial" } });
    expect(fontSelect).toHaveValue("Arial");

    fireEvent.click(screen.getByRole("button", { name: /^Save Slide$/i }));

    await waitFor(() => {
      expect(mockApi.patchSlide).toHaveBeenCalledWith(
        "deck-1",
        "slide-1",
        expect.objectContaining({
          style: expect.objectContaining({
            fontFamily: "Arial",
          }),
        }),
      );
    });
  });

  it("supports Ctrl+A multi-slide selection, Shift+Click, bulk style patch, and bulk delete", async () => {
    mockApi.bulkPatchSlides.mockResolvedValueOnce({ ...sampleReview, activeVersion: 2 });
    mockApi.bulkDeleteSlides.mockResolvedValueOnce({
      ...sampleReview,
      activeVersion: 3,
      slides: [sampleReview.slides[0]],
    });

    renderEditor();
    const titleInput = await screen.findByLabelText("Direct slide title");

    // Ctrl+A inside a text input must NOT trigger multi-slide selection
    fireEvent.keyDown(titleInput, { key: "a", ctrlKey: true });
    expect(screen.queryByRole("region", { name: /Bulk edit selected slides/i })).not.toBeInTheDocument();

    // Ctrl+A outside inputs selects all slides and opens the Bulk Edit Bar
    fireEvent.keyDown(window, { key: "a", ctrlKey: true });
    const bulkRegion = await screen.findByRole("region", { name: /Bulk edit selected slides/i });
    expect(bulkRegion).toHaveTextContent("2 slides selected");
    expect(screen.getByRole("button", { name: /Delete Selected/i })).toBeDisabled();

    // Apply bulk font family + title size
    fireEvent.change(screen.getByLabelText("Bulk font family"), { target: { value: "Inter" } });
    fireEvent.change(screen.getByLabelText("Bulk title font size"), { target: { value: "30" } });
    fireEvent.click(screen.getByRole("button", { name: /Apply to Selected/i }));

    await waitFor(() => {
      expect(mockApi.bulkPatchSlides).toHaveBeenCalledWith(
        "deck-1",
        expect.objectContaining({
          slideIds: ["slide-1", "slide-2"],
          stylePatch: expect.objectContaining({
            fontFamily: "Inter",
            titleFontSize: 30,
          }),
        }),
      );
    });

    // Clear selection, then select only slide 2 via checkbox and bulk-delete it
    fireEvent.click(within(bulkRegion).getByRole("button", { name: /^Clear$/i }));
    expect(screen.queryByRole("region", { name: /Bulk edit selected slides/i })).not.toBeInTheDocument();

    fireEvent.click(screen.getByLabelText("Select slide 2"));
    expect(await screen.findByRole("region", { name: /Bulk edit selected slides/i })).toHaveTextContent("1 slides selected");
    const deleteBtn = screen.getByRole("button", { name: /Delete Selected/i });
    expect(deleteBtn).not.toBeDisabled();
    fireEvent.click(deleteBtn);

    await waitFor(() => {
      expect(mockApi.bulkDeleteSlides).toHaveBeenCalledWith(
        "deck-1",
        expect.objectContaining({
          slideIds: ["slide-2"],
        }),
      );
    });
  });

  it("renders Cover slides on 1440x810 templates with 960pt-reference 36/18/CENTER defaults", async () => {
    const canvaCoverReview: DeckReview = {
      ...sampleReview,
      template: {
        ...sampleReview.template!,
        pageWidth: 1440,
        pageHeight: 810,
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
            titleBox: { xPct: 10, yPct: 30, widthPct: 80, heightPct: 20 },
            subtitleBox: { xPct: 15, yPct: 55, widthPct: 70, heightPct: 12 },
          },
        ],
      },
      slides: [
        {
          ...sampleReview.slides[0],
          layoutKey: "SLIDE_COVER",
          title: "Canva Cover Title",
          subtitle: "Cover Subtitle",
          bullets: [],
          style: undefined,
        },
      ],
    };
    mockApi.getDeckReview.mockResolvedValue(canvaCoverReview);

    renderEditor();
    const coverTitle = await screen.findByLabelText("Direct slide title");
    const coverSubtitle = screen.getByLabelText("Direct slide subtitle");

    expect(coverTitle).toHaveClass("text-center");
    expect(coverTitle).toHaveStyle({ fontSize: "36px" });
    expect(coverSubtitle).toHaveStyle({ fontSize: "18px" });
  });
});
