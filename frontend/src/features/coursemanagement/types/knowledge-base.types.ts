export type DocumentVisibility = "PRIVATE" | "DEPARTMENT" | "ORG";

export type KnowledgeDocumentStatus = "PROCESSING" | "READY" | "FAILED";

export interface KnowledgeIngestionJob {
  id: string;
  document_id: string;
  status: string;
  progress_percent: number;
  error_message?: string | null;
  retry_count: number;
  created_at: string;
  updated_at: string;
}

export interface KnowledgeDocumentSection {
  id: string;
  parent_section_id?: string | null;
  section_order: number;
  heading_level: number;
  title: string;
  section_path: string;
  page_start?: number | null;
  page_end?: number | null;
  summary?: string | null;
}

export interface KnowledgeDocumentSummary {
  id: string;
  owner_user_id: number;
  department_id?: number | null;
  visibility: DocumentVisibility | string;
  title: string;
  original_filename: string;
  mime_type: string;
  source_type: string;
  file_size_bytes: number;
  status: KnowledgeDocumentStatus;
  page_count?: number | null;
  summary_text?: string | null;
  created_at: string;
  updated_at: string;
}

export interface KnowledgeDocumentDetail extends KnowledgeDocumentSummary {
  sections: KnowledgeDocumentSection[];
  latest_job?: KnowledgeIngestionJob | null;
}

export interface KnowledgeDocumentUploadResponse {
  document: KnowledgeDocumentSummary;
  job: KnowledgeIngestionJob;
  deduplicated?: boolean;
}

export interface KnowledgeCourseLink {
  id: string;
  course_id: number;
  module_id?: number | null;
  lesson_id?: number | null;
  document_id: string;
  linked_by_user_id: number;
  created_at: string;
}

export interface RawKnowledgeCitation {
  chunkId?: string | null;
  chunk_id?: string | null;
  sectionId?: string | null;
  section_id?: string | null;
  documentId?: string;
  document_id?: string;
  filename: string;
  sectionPath?: string | null;
  section_path?: string | null;
  pageStart?: number | null;
  page_start?: number | null;
  pageEnd?: number | null;
  page_end?: number | null;
  slideNumber?: number | null;
  slide_number?: number | null;
  snippet: string;
}

export interface KnowledgeCitation {
  chunkId?: string | null;
  sectionId?: string | null;
  documentId: string;
  filename: string;
  sectionPath?: string | null;
  pageStart?: number | null;
  pageEnd?: number | null;
  slideNumber?: number | null;
  snippet: string;
}

export function normalizeCitation(raw: RawKnowledgeCitation): KnowledgeCitation {
  return {
    chunkId: raw.chunkId ?? raw.chunk_id ?? null,
    sectionId: raw.sectionId ?? raw.section_id ?? null,
    documentId: raw.documentId ?? raw.document_id ?? "",
    filename: raw.filename,
    sectionPath: raw.sectionPath ?? raw.section_path ?? null,
    pageStart: raw.pageStart ?? raw.page_start ?? null,
    pageEnd: raw.pageEnd ?? raw.page_end ?? null,
    slideNumber: raw.slideNumber ?? raw.slide_number ?? null,
    snippet: raw.snippet ?? "",
  };
}
