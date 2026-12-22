import axiosInstance from "@/shared/api/axios";
import { toNumericMediaId } from "@/features/coursemanagement/api/lesson-media.api";
import type {
  AddSlideInput,
  BulkDeleteSlidesInput,
  BulkPatchSlidesInput,
  DeckReview,
  LessonOutline,
  PatchSlideInput,
  RegenerateSlideInput,
  ReorderSlidesInput,
  ReviewDeckInput,
  SlideTemplate,
  UpdateDeckTemplateInput,
} from "@/features/coursemanagement/types/slide-studio.types";

const BASE = "/v1/lesson-media";

export const slideStudioApi = {
  // ---- PPTX Templates ----
  async uploadTemplate(
    file: File,
    options?: { name?: string; courseId?: string },
  ): Promise<SlideTemplate> {
    const formData = new FormData();
    formData.append("file", file);
    if (options?.name?.trim()) {
      formData.append("name", options.name.trim());
    }
    if (options?.courseId) {
      formData.append("courseId", String(toNumericMediaId(options.courseId)));
    }
    const res = await axiosInstance.post<SlideTemplate>(`${BASE}/templates`, formData, {
      headers: { "Content-Type": "multipart/form-data" },
    });
    return res.data;
  },

  async listTemplates(courseId?: string): Promise<SlideTemplate[]> {
    const params = courseId ? { courseId: toNumericMediaId(courseId) } : undefined;
    const res = await axiosInstance.get<SlideTemplate[]>(`${BASE}/templates`, { params });
    return Array.isArray(res.data) ? res.data : [];
  },

  async getTemplate(templateId: string): Promise<SlideTemplate> {
    const res = await axiosInstance.get<SlideTemplate>(
      `${BASE}/templates/${encodeURIComponent(templateId)}`,
    );
    return res.data;
  },

  async deleteTemplate(templateId: string): Promise<void> {
    await axiosInstance.delete(`${BASE}/templates/${encodeURIComponent(templateId)}`);
  },

  async fetchTemplateLayoutPreview(templateId: string, layoutKey: string): Promise<Blob> {
    const res = await axiosInstance.get<Blob>(
      `${BASE}/templates/${encodeURIComponent(templateId)}/layouts/${encodeURIComponent(layoutKey)}/preview`,
      { responseType: "blob" },
    );
    return res.data;
  },

  async fetchSlideImage(slideId: string): Promise<Blob> {
    const res = await axiosInstance.get<Blob>(
      `${BASE}/slides/${encodeURIComponent(slideId)}/image`,
      { responseType: "blob" },
    );
    return res.data;
  },

  async fetchSlideVisual(slideId: string, slotId?: string): Promise<Blob> {
    const res = await axiosInstance.get<Blob>(
      `${BASE}/slides/${encodeURIComponent(slideId)}/visual`,
      {
        responseType: "blob",
        params: slotId ? { slotId } : undefined,
      },
    );
    return res.data;
  },

  // ---- DOCX Outlines ----
  async uploadDocxOutline(
    file: File,
    courseId: string,
    lessonId?: string,
  ): Promise<LessonOutline> {
    const formData = new FormData();
    formData.append("file", file);
    formData.append("courseId", String(toNumericMediaId(courseId)));
    if (lessonId) {
      formData.append("lessonId", String(toNumericMediaId(lessonId)));
    }
    const res = await axiosInstance.post<LessonOutline>(`${BASE}/outlines/docx`, formData, {
      headers: { "Content-Type": "multipart/form-data" },
    });
    return res.data;
  },

  async listCourseOutlines(courseId: string): Promise<LessonOutline[]> {
    const numCourseId = toNumericMediaId(courseId);
    const res = await axiosInstance.get<LessonOutline[]>(
      `${BASE}/courses/${numCourseId}/outlines`,
    );
    return Array.isArray(res.data) ? res.data : [];
  },

  async listLessonOutlines(courseId: string, lessonId: string): Promise<LessonOutline[]> {
    const numCourseId = toNumericMediaId(courseId);
    const numLessonId = toNumericMediaId(lessonId);
    const res = await axiosInstance.get<LessonOutline[]>(
      `${BASE}/lessons/${numCourseId}/${numLessonId}/outlines`,
    );
    return Array.isArray(res.data) ? res.data : [];
  },

  async getOutline(outlineId: string): Promise<LessonOutline> {
    const res = await axiosInstance.get<LessonOutline>(
      `${BASE}/outlines/${encodeURIComponent(outlineId)}`,
    );
    return res.data;
  },

  async deleteOutline(outlineId: string): Promise<void> {
    await axiosInstance.delete(`${BASE}/outlines/${encodeURIComponent(outlineId)}`);
  },

  // ---- Slide Review & Direct Editing ----
  async getDeckReview(deckId: string): Promise<DeckReview> {
    const res = await axiosInstance.get<DeckReview>(
      `${BASE}/decks/${encodeURIComponent(deckId)}/review`,
    );
    return res.data;
  },

  async patchSlide(
    deckId: string,
    slideId: string,
    input: PatchSlideInput,
  ): Promise<DeckReview> {
    const res = await axiosInstance.patch<DeckReview>(
      `${BASE}/decks/${encodeURIComponent(deckId)}/slides/${encodeURIComponent(slideId)}`,
      input,
    );
    return res.data;
  },

  async addSlide(deckId: string, input: AddSlideInput): Promise<DeckReview> {
    const res = await axiosInstance.post<DeckReview>(
      `${BASE}/decks/${encodeURIComponent(deckId)}/slides`,
      input,
    );
    return res.data;
  },

  async deleteSlide(
    deckId: string,
    slideId: string,
    expectedVersion?: number,
  ): Promise<DeckReview> {
    const res = await axiosInstance.delete<DeckReview>(
      `${BASE}/decks/${encodeURIComponent(deckId)}/slides/${encodeURIComponent(slideId)}`,
      { params: expectedVersion !== undefined ? { expectedVersion } : undefined },
    );
    return res.data;
  },

  async bulkPatchSlides(
    deckId: string,
    input: BulkPatchSlidesInput,
  ): Promise<DeckReview> {
    const res = await axiosInstance.patch<DeckReview>(
      `${BASE}/decks/${encodeURIComponent(deckId)}/slides/bulk`,
      input,
    );
    return res.data;
  },

  async bulkDeleteSlides(
    deckId: string,
    input: BulkDeleteSlidesInput,
  ): Promise<DeckReview> {
    const res = await axiosInstance.post<DeckReview>(
      `${BASE}/decks/${encodeURIComponent(deckId)}/slides/bulk-delete`,
      input,
    );
    return res.data;
  },

  async reorderSlides(deckId: string, input: ReorderSlidesInput): Promise<DeckReview> {
    const res = await axiosInstance.put<DeckReview>(
      `${BASE}/decks/${encodeURIComponent(deckId)}/slides/reorder`,
      input,
    );
    return res.data;
  },

  async regenerateSlide(
    deckId: string,
    slideId: string,
    input: RegenerateSlideInput,
  ): Promise<DeckReview> {
    const res = await axiosInstance.post<DeckReview>(
      `${BASE}/decks/${encodeURIComponent(deckId)}/slides/${encodeURIComponent(slideId)}/regenerate`,
      input,
    );
    return res.data;
  },

  async regenerateSlideVisual(
    deckId: string,
    slideId: string,
    input?: Partial<RegenerateSlideInput>,
  ): Promise<DeckReview> {
    const res = await axiosInstance.post<DeckReview>(
      `${BASE}/decks/${encodeURIComponent(deckId)}/slides/${encodeURIComponent(slideId)}/visual/regenerate`,
      input ?? {},
    );
    return res.data;
  },

  async deleteSlideVisual(
    deckId: string,
    slideId: string,
    expectedVersion?: number,
  ): Promise<DeckReview> {
    const res = await axiosInstance.delete<DeckReview>(
      `${BASE}/decks/${encodeURIComponent(deckId)}/slides/${encodeURIComponent(slideId)}/visual`,
      { params: expectedVersion !== undefined ? { expectedVersion } : undefined },
    );
    return res.data;
  },

  async reviewDeck(deckId: string, input: ReviewDeckInput): Promise<DeckReview> {
    const res = await axiosInstance.post<DeckReview>(
      `${BASE}/decks/${encodeURIComponent(deckId)}/review`,
      input,
    );
    return res.data;
  },

  async updateDeckTemplate(
    deckId: string,
    input: UpdateDeckTemplateInput,
  ): Promise<DeckReview> {
    const res = await axiosInstance.patch<DeckReview>(
      `${BASE}/decks/${encodeURIComponent(deckId)}/template`,
      input,
    );
    return res.data;
  },
};
