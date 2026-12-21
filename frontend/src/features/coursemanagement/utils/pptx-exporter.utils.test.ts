import {
  buildPptxFilename,
  generatePptxArchive,
} from "@/features/coursemanagement/utils/pptx-exporter.utils";
import { describe, expect, it } from "vitest";

describe("pptx-exporter.utils", () => {
  it("builds a valid OpenXML .pptx ZIP archive containing slides and speaker notes", () => {
    const result = generatePptxArchive("Spring Microservices", [
      {
        id: "s1",
        order: 1,
        title: "Bounded Contexts",
        subtitle: "Service isolation",
        bullets: ["Own database per service", "Communicate over REST/events"],
        narrationScript: "Each microservice must own its schema.",
      },
      {
        id: "s2",
        order: 2,
        title: "API Gateway Security",
        bullets: ["Verify JWT via JWKS"],
        narrationScript: "Validate signatures at the edge.",
      },
    ]);

    expect(result.filename).toBe("spring-microservices.pptx");
    expect(result.bytes.byteLength).toBeGreaterThan(1500);
    // ZIP local file header signature PK\x03\x04
    expect(result.bytes[0]).toBe(0x50);
    expect(result.bytes[1]).toBe(0x4b);
    expect(result.bytes[2]).toBe(0x03);
    expect(result.bytes[3]).toBe(0x04);

    const ascii = new TextDecoder().decode(result.bytes);
    expect(ascii).toContain("[Content_Types].xml");
    expect(ascii).toContain("ppt/presentation.xml");
    expect(ascii).toContain("ppt/slides/slide1.xml");
    expect(ascii).toContain("ppt/slides/slide2.xml");
    expect(ascii).toContain("ppt/notesSlides/notesSlide1.xml");
    expect(ascii).toContain("Bounded Contexts");
    expect(ascii).toContain("Each microservice must own its schema.");
  });

  it("sanitizes filename slugs including Vietnamese diacritics", () => {
    expect(buildPptxFilename("  AI & Cloud: Week 1!  ")).toBe(
      "ai-cloud-week-1.pptx",
    );
    expect(
      buildPptxFilename("Ký hiệu Big O và cách đánh giá hiệu năng code"),
    ).toBe("ky-hieu-big-o-va-cach-danh-gia-hieu-nang-code.pptx");
  });
});
