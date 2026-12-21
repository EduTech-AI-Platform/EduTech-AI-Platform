import type {
  DocumentVisibility,
  KnowledgeCourseLink,
  KnowledgeDocumentDetail,
  KnowledgeDocumentSummary,
  KnowledgeDocumentUploadResponse,
} from "@/features/coursemanagement/types/knowledge-base.types";
import axiosInstance from "@/shared/api/axios";

const KNOWLEDGE_BASE = "/v1/knowledge";
const MAX_UPLOAD_BYTES = 50 * 1024 * 1024;
const ALLOWED_EXTENSIONS = [".pdf", ".docx", ".pptx", ".md", ".markdown"];

export function validateKnowledgeFile(file: File): string | null {
  const lower = file.name.toLowerCase();
  const hasAllowedExt = ALLOWED_EXTENSIONS.some((ext) => lower.endsWith(ext));
  if (!hasAllowedExt) {
    return "Only PDF, DOCX, PPTX, and Markdown (.md) files are supported.";
  }
  if (file.size <= 0) {
    return "Selected file is empty.";
  }
  if (file.size > MAX_UPLOAD_BYTES) {
    return "File exceeds the 50 MB upload limit.";
  }
  return null;
}

export function isKnowledgeAdapterDisabled(): boolean {
  return (
    import.meta.env.MODE === "test" ||
    import.meta.env.VITE_USE_MOCK_MEDIA === "true"
  );
}

export const knowledgeBaseApi = {
  async uploadDocument(
    file: File,
    options?: { title?: string; visibility?: DocumentVisibility },
  ): Promise<KnowledgeDocumentUploadResponse> {
    const validationError = validateKnowledgeFile(file);
    if (validationError) {
      throw new Error(validationError);
    }

    const formData = new FormData();
    formData.append("file", file);
    if (options?.title?.trim()) {
      formData.append("title", options.title.trim());
    }
    formData.append("visibility", options?.visibility ?? "PRIVATE");

    const { data } = await axiosInstance.post<KnowledgeDocumentUploadResponse>(
      `${KNOWLEDGE_BASE}/documents`,
      formData,
      {
        headers: { "Content-Type": "multipart/form-data" },
        timeout: 60000,
      },
    );
    return data;
  },

  async listDocuments(): Promise<KnowledgeDocumentSummary[]> {
    if (isKnowledgeAdapterDisabled()) return [];
    const { data } = await axiosInstance.get<KnowledgeDocumentSummary[]>(
      `${KNOWLEDGE_BASE}/documents`,
    );
    return Array.isArray(data) ? data : [];
  },

  async getDocument(documentId: string): Promise<KnowledgeDocumentDetail> {
    const { data } = await axiosInstance.get<KnowledgeDocumentDetail>(
      `${KNOWLEDGE_BASE}/documents/${encodeURIComponent(documentId)}`,
    );
    return data;
  },

  async listCourseLinks(courseId: string): Promise<KnowledgeCourseLink[]> {
    if (isKnowledgeAdapterDisabled()) return [];
    if (!/^\d+$/.test(courseId)) return [];
    const { data } = await axiosInstance.get<KnowledgeCourseLink[]>(
      `${KNOWLEDGE_BASE}/courses/${courseId}/links`,
    );
    return Array.isArray(data) ? data : [];
  },

  async deleteDocument(documentId: string, force = false): Promise<void> {
    await axiosInstance.delete(
      `${KNOWLEDGE_BASE}/documents/${encodeURIComponent(documentId)}`,
      { params: { force } },
    );
  },
};
