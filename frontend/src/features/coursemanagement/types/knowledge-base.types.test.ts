import { normalizeCitation } from "@/features/coursemanagement/types/knowledge-base.types";
import { describe, expect, it } from "vitest";

describe("normalizeCitation", () => {
  it("normalizes camelCase citations from course-service", () => {
    const result = normalizeCitation({
      sectionId: "sec-1",
      documentId: "doc-1",
      filename: "CIS.pdf",
      sectionPath: "Section 1 > JD Analysis",
      pageStart: 1,
      pageEnd: 2,
      snippet: "Analyze Company, Job, Interviewer",
    });

    expect(result).toEqual({
      chunkId: null,
      sectionId: "sec-1",
      documentId: "doc-1",
      filename: "CIS.pdf",
      sectionPath: "Section 1 > JD Analysis",
      pageStart: 1,
      pageEnd: 2,
      slideNumber: null,
      snippet: "Analyze Company, Job, Interviewer",
    });
  });

  it("normalizes snake_case citations from knowledge-service / lesson-media-service", () => {
    const result = normalizeCitation({
      chunk_id: "chunk-9",
      document_id: "doc-2",
      filename: "Guide.pptx",
      section_path: "Slide 3",
      page_start: 3,
      page_end: 3,
      slide_number: 3,
      snippet: "Chunk snippet",
    });

    expect(result).toEqual({
      chunkId: "chunk-9",
      sectionId: null,
      documentId: "doc-2",
      filename: "Guide.pptx",
      sectionPath: "Slide 3",
      pageStart: 3,
      pageEnd: 3,
      slideNumber: 3,
      snippet: "Chunk snippet",
    });
  });
});
