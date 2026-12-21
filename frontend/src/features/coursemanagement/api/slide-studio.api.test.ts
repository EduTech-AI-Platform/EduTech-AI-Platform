import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/shared/api/axios", () => ({
  default: {
    get: vi.fn(),
    post: vi.fn(),
    patch: vi.fn(),
    put: vi.fn(),
    delete: vi.fn(),
  },
}));

import axiosInstance from "@/shared/api/axios";
import { slideStudioApi } from "@/features/coursemanagement/api/slide-studio.api";

describe("slideStudioApi", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("uploads a .pptx template via multipart FormData", async () => {
    vi.mocked(axiosInstance.post).mockResolvedValueOnce({
      data: { id: "tpl-1", name: "Brand Theme", layouts: [] },
    });

    const file = new File(["pptx-bytes"], "brand.pptx", {
      type: "application/vnd.openxmlformats-officedocument.presentationml.presentation",
    });
    const result = await slideStudioApi.uploadTemplate(file, {
      name: "Brand Theme",
      courseId: "12",
    });

    expect(axiosInstance.post).toHaveBeenCalledWith(
      "/v1/lesson-media/templates",
      expect.any(FormData),
      { headers: { "Content-Type": "multipart/form-data" } },
    );
    const sentForm = vi.mocked(axiosInstance.post).mock.calls[0][1] as FormData;
    expect(sentForm.get("name")).toBe("Brand Theme");
    expect(sentForm.get("courseId")).toBe("12");
    expect(result.id).toBe("tpl-1");
  });

  it("lists templates filtered by courseId", async () => {
    vi.mocked(axiosInstance.get).mockResolvedValueOnce({ data: [] });

    await slideStudioApi.listTemplates("12");

    expect(axiosInstance.get).toHaveBeenCalledWith("/v1/lesson-media/templates", {
      params: { courseId: 12 },
    });
  });

  it("uploads a .docx outline via multipart FormData", async () => {
    vi.mocked(axiosInstance.post).mockResolvedValueOnce({
      data: { id: "out-1", documentTitle: "Spring Security", sections: [] },
    });

    const file = new File(["docx-bytes"], "outline.docx", {
      type: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
    });
    const res = await slideStudioApi.uploadDocxOutline(file, "12", "34");

    expect(axiosInstance.post).toHaveBeenCalledWith(
      "/v1/lesson-media/outlines/docx",
      expect.any(FormData),
      { headers: { "Content-Type": "multipart/form-data" } },
    );
    const sentForm = vi.mocked(axiosInstance.post).mock.calls[0][1] as FormData;
    expect(sentForm.get("courseId")).toBe("12");
    expect(sentForm.get("lessonId")).toBe("34");
    expect(res.id).toBe("out-1");
  });

  it("calls slide review and direct edit endpoints with exact payloads", async () => {
    vi.mocked(axiosInstance.get).mockResolvedValueOnce({ data: { deckId: "d1", slides: [] } });
    vi.mocked(axiosInstance.patch).mockResolvedValueOnce({ data: { deckId: "d1", activeVersion: 2 } });
    vi.mocked(axiosInstance.post).mockResolvedValue({ data: { deckId: "d1", activeVersion: 3 } });
    vi.mocked(axiosInstance.put).mockResolvedValueOnce({ data: { deckId: "d1", activeVersion: 4 } });
    vi.mocked(axiosInstance.delete).mockResolvedValueOnce({ data: { deckId: "d1", activeVersion: 5 } });

    await slideStudioApi.getDeckReview("d1");
    expect(axiosInstance.get).toHaveBeenCalledWith("/v1/lesson-media/decks/d1/review");

    await slideStudioApi.patchSlide("d1", "s1", {
      expectedVersion: 1,
      title: "New Title",
      layoutKey: "TITLE",
      style: { titleColor: "#FFFFFF", textAlign: "CENTER" },
    });
    expect(axiosInstance.patch).toHaveBeenCalledWith("/v1/lesson-media/decks/d1/slides/s1", {
      expectedVersion: 1,
      title: "New Title",
      layoutKey: "TITLE",
      style: { titleColor: "#FFFFFF", textAlign: "CENTER" },
    });

    await slideStudioApi.addSlide("d1", {
      expectedVersion: 2,
      title: "Bonus Slide",
    });
    expect(axiosInstance.post).toHaveBeenCalledWith("/v1/lesson-media/decks/d1/slides", {
      expectedVersion: 2,
      title: "Bonus Slide",
    });

    await slideStudioApi.reorderSlides("d1", {
      expectedVersion: 3,
      slideIds: ["s2", "s1"],
    });
    expect(axiosInstance.put).toHaveBeenCalledWith("/v1/lesson-media/decks/d1/slides/reorder", {
      expectedVersion: 3,
      slideIds: ["s2", "s1"],
    });

    await slideStudioApi.regenerateSlide("d1", "s1", {
      expectedVersion: 4,
      instruction: "Add a Java code snippet",
    });
    expect(axiosInstance.post).toHaveBeenCalledWith(
      "/v1/lesson-media/decks/d1/slides/s1/regenerate",
      { expectedVersion: 4, instruction: "Add a Java code snippet" },
    );

    await slideStudioApi.reviewDeck("d1", {
      status: "APPROVED",
      reviewNote: "Approved for video",
    });
    expect(axiosInstance.post).toHaveBeenCalledWith("/v1/lesson-media/decks/d1/review", {
      status: "APPROVED",
      reviewNote: "Approved for video",
    });

    await slideStudioApi.deleteSlide("d1", "s2", 5);
    expect(axiosInstance.delete).toHaveBeenCalledWith("/v1/lesson-media/decks/d1/slides/s2", {
      params: { expectedVersion: 5 },
    });
  });
});
