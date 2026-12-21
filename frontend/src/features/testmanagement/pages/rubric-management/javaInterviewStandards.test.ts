import { describe, expect, it } from "vitest";
import { INTERVIEW_TARGET_LEVELS } from "../../utils/interview_target_levels";
import { criterionErrors, points } from "./rubric-preview.data";
import { javaInterviewStandard } from "./javaInterviewStandards";

describe("Java interview standards", () => {
  it.each(INTERVIEW_TARGET_LEVELS)("covers the entire $label scoring scale without gaps", ({ value }) => {
    const { criteria } = javaInterviewStandard(value);
    expect(criterionErrors(criteria)).toEqual([]);
    expect(points(criteria)).toBe(10);
    for (const row of criteria) {
      expect(row.targetLevel).toBe(value);
      expect(row.levels?.[3].description).toBe(row.description);
      const bands = row.levels!;
      for (let i = 1; i < bands.length; i++)
        expect(bands[i].minScore - bands[i - 1].maxScore).toBeCloseTo(0.01);
    }
  });

  it("uses different expectations for the same skill across levels", () => {
    const a = javaInterviewStandard("FRESHER");
    const b = javaInterviewStandard("SENIOR");
    a.criteria.forEach((item, i) => {
      expect(item.name).toBe(b.criteria[i].name);
      expect(item.description).not.toBe(b.criteria[i].description);
      expect(item.id).not.toBe(b.criteria[i].id);
    });
  });
});
