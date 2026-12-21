import { parseSyllabusJson } from "@/features/coursemanagement/utils/syllabus-draft.schema";
import { describe, expect, it } from "vitest";

function makeValidPayload(overrides: Record<string, unknown> = {}) {
  return {
    title: "Spring Boot Microservices",
    subtitle: "Build resilient distributed systems",
    description: "Hands-on microservices course",
    category: "Backend & Cloud",
    level: "INTERMEDIATE",
    estimatedHours: 8,
    skills: ["Java 21", "Spring Cloud"],
    learningOutcomes: ["Design bounded contexts"],
    modules: [
      {
        title: "Module 1: Foundations",
        description: "Core patterns",
        lessons: [
          {
            title: "Service Discovery",
            type: "VIDEO",
            durationMinutes: 15,
            summary: "Eureka overview",
          },
          {
            title: "Architecture Quiz",
            type: "QUIZ",
            durationMinutes: 10,
            summary: "Checkpoint quiz",
          },
        ],
      },
    ],
    ...overrides,
  };
}

describe("syllabus-draft.schema / parseSyllabusJson", () => {
  it("parses a valid JSON draft and applies default optional fields", () => {
    const minimalValid = {
      title: "  Clean Architecture  ",
      level: "BEGINNER",
      estimatedHours: 6,
      modules: [
        {
          title: "Module 1",
          lessons: [
            {
              title: "Intro",
              type: "READING",
              durationMinutes: 12,
            },
          ],
        },
      ],
    };

    const result = parseSyllabusJson(JSON.stringify(minimalValid));

    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data.title).toBe("Clean Architecture");
      expect(result.data.subtitle).toBe("");
      expect(result.data.description).toBe("");
      expect(result.data.category).toBe("Backend & Cloud");
      expect(result.data.skills).toEqual([]);
      expect(result.data.learningOutcomes).toEqual([]);
      expect(result.data.modules[0].description).toBe("");
      expect(result.data.modules[0].lessons[0].summary).toBe("");
    }
  });

  it("rejects empty input and invalid JSON syntax with a clear error message", () => {
    const emptyResult = parseSyllabusJson("   ");
    expect(emptyResult.success).toBe(false);
    if (!emptyResult.success) {
      expect(emptyResult.errorMessage).toMatch(/empty/i);
    }

    const syntaxResult = parseSyllabusJson("{ invalid json");
    expect(syntaxResult.success).toBe(false);
    if (!syntaxResult.success) {
      expect(syntaxResult.errorMessage).toMatch(/Invalid JSON syntax/i);
    }
  });

  it("rejects empty modules or empty lessons with issue path and message", () => {
    const noModules = parseSyllabusJson(
      JSON.stringify(makeValidPayload({ modules: [] })),
    );
    expect(noModules.success).toBe(false);
    if (!noModules.success) {
      expect(noModules.errorMessage).toContain("modules");
      expect(noModules.errorMessage).toContain("at least 1 module");
    }

    const noLessons = parseSyllabusJson(
      JSON.stringify(
        makeValidPayload({
          modules: [{ title: "Empty Module", description: "", lessons: [] }],
        }),
      ),
    );
    expect(noLessons.success).toBe(false);
    if (!noLessons.success) {
      expect(noLessons.errorMessage).toContain("modules[0].lessons");
      expect(noLessons.errorMessage).toContain("at least 1 lesson");
    }
  });

  it("rejects out-of-range durationMinutes and estimatedHours", () => {
    const zeroDuration = parseSyllabusJson(
      JSON.stringify(
        makeValidPayload({
          modules: [
            {
              title: "M1",
              lessons: [{ title: "L1", type: "VIDEO", durationMinutes: 0 }],
            },
          ],
        }),
      ),
    );
    expect(zeroDuration.success).toBe(false);
    if (!zeroDuration.success) {
      expect(zeroDuration.errorMessage).toContain(
        "modules[0].lessons[0].durationMinutes",
      );
      expect(zeroDuration.errorMessage).toContain("at least 1 minute");
    }

    const tooLongDuration = parseSyllabusJson(
      JSON.stringify(
        makeValidPayload({
          modules: [
            {
              title: "M1",
              lessons: [{ title: "L1", type: "VIDEO", durationMinutes: 181 }],
            },
          ],
        }),
      ),
    );
    expect(tooLongDuration.success).toBe(false);
    if (!tooLongDuration.success) {
      expect(tooLongDuration.errorMessage).toContain(
        "modules[0].lessons[0].durationMinutes",
      );
      expect(tooLongDuration.errorMessage).toContain("180");
    }

    const badHours = parseSyllabusJson(
      JSON.stringify(makeValidPayload({ estimatedHours: 501 })),
    );
    expect(badHours.success).toBe(false);
    if (!badHours.success) {
      expect(badHours.errorMessage).toContain("estimatedHours");
    }
  });

  it("rejects invalid LessonType, CourseLevel, and blank skills or learningOutcomes", () => {
    const invalidEnums = parseSyllabusJson(
      JSON.stringify(
        makeValidPayload({
          level: "EXPERT",
          modules: [
            {
              title: "M1",
              lessons: [{ title: "L1", type: "AUDIO", durationMinutes: 10 }],
            },
          ],
        }),
      ),
    );
    expect(invalidEnums.success).toBe(false);
    if (!invalidEnums.success) {
      expect(invalidEnums.errorMessage).toContain("level");
      expect(invalidEnums.errorMessage).toContain("modules[0].lessons[0].type");
    }

    const blankArrays = parseSyllabusJson(
      JSON.stringify(
        makeValidPayload({
          skills: ["   "],
          learningOutcomes: [""],
        }),
      ),
    );
    expect(blankArrays.success).toBe(false);
    if (!blankArrays.success) {
      expect(blankArrays.errorMessage).toContain("skills[0]");
      expect(blankArrays.errorMessage).toContain("learningOutcomes[0]");
    }
  });

  it("rejects non-object JSON roots, whitespace-only titles, floats, zero estimatedHours, and overlong strings", () => {
    for (const nonObject of ["null", "[]", '"just a string"', "123", "true"]) {
      const res = parseSyllabusJson(nonObject);
      expect(res.success).toBe(false);
      if (!res.success) {
        expect(res.errorMessage).toContain("syllabus:");
      }
    }

    const whitespaceTitles = parseSyllabusJson(
      JSON.stringify(
        makeValidPayload({
          title: "   \t\n ",
          modules: [
            {
              title: "   ",
              lessons: [
                {
                  title: "  ",
                  type: "VIDEO",
                  durationMinutes: 10.5,
                },
              ],
            },
          ],
          estimatedHours: 0,
        }),
      ),
    );
    expect(whitespaceTitles.success).toBe(false);
    if (!whitespaceTitles.success) {
      expect(whitespaceTitles.errorMessage).toContain("title:");
      expect(whitespaceTitles.errorMessage).toContain("modules[0].title");
      expect(whitespaceTitles.errorMessage).toContain("modules[0].lessons[0].title");
      expect(whitespaceTitles.errorMessage).toContain("whole number");
      expect(whitespaceTitles.errorMessage).toContain("estimatedHours");
    }

    const floatHoursAndLongStrings = parseSyllabusJson(
      JSON.stringify(
        makeValidPayload({
          title: "A".repeat(256),
          subtitle: "B".repeat(501),
          estimatedHours: 4.5,
        }),
      ),
    );
    expect(floatHoursAndLongStrings.success).toBe(false);
    if (!floatHoursAndLongStrings.success) {
      expect(floatHoursAndLongStrings.errorMessage).toContain("title:");
      expect(floatHoursAndLongStrings.errorMessage).toContain("subtitle:");
      expect(floatHoursAndLongStrings.errorMessage).toContain("estimatedHours:");
    }
  });
});
