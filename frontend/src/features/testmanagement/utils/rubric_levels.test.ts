import { describe, expect, it } from "vitest";
import { defaultLevels, levelErrors, levelForScore, mapLevelsFromApi, type RubricLevel } from "./rubric_levels";

const level = (label: string, minScore: number, maxScore: number): RubricLevel => ({ label, minScore, maxScore, description: "" });

describe("levelForScore", () => {
  const levels = defaultLevels(5);
  it.each([[0, "Not yet"], [1.99, "Not yet"], [2, "Meets"], [3.74, "Meets"], [3.75, "Excellent"], [5, "Excellent"]])("score %s falls in %s", (score, label) => {
    expect(levelForScore(levels, score)?.label).toBe(label);
  });
  it("highlights nothing in a gap", () => {
    expect(levelForScore([level("Low", 0, 1.99), level("High", 3, 5)], 2.5)).toBeUndefined();
  });
});

describe("defaultLevels", () => {
  it("splits at 40% and 75% without overlapping at the boundary", () => {
    expect(defaultLevels(5).map(item => [item.label, item.minScore, item.maxScore])).toEqual([["Not yet", 0, 1.99], ["Meets", 2, 3.74], ["Excellent", 3.75, 5]]);
    expect(defaultLevels(3).map(item => [item.minScore, item.maxScore])).toEqual([[0, 1.19], [1.2, 2.24], [2.25, 3]]);
  });
});

describe("levelErrors", () => {
  it("accepts no levels or a valid set", () => {
    expect(levelErrors([], 5)).toEqual([]);
    expect(levelErrors(defaultLevels(5), 5)).toEqual([]);
  });
  it("requires 0 or 2 to 5 levels", () => {
    expect(levelErrors([level("Only", 0, 5)], 5)).toContain("A criterion needs 0 or 2 to 5 levels");
    expect(levelErrors([0, 1, 2, 3, 4, 5].map(i => level(`L${i}`, i * 0.8, i * 0.8 + 0.5)), 5)).toContain("A criterion needs 0 or 2 to 5 levels");
  });
  it("rejects overlap, wrong start and wrong end", () => {
    expect(levelErrors([level("Low", 0, 2.5), level("High", 2.5, 5)], 5)).toContain("Level ranges must not overlap");
    expect(levelErrors([level("Low", 1, 2), level("High", 3, 5)], 5)).toContain("The lowest level must start at 0");
    expect(levelErrors([level("Low", 0, 2), level("High", 3, 4.5)], 5)).toContain("The highest level must end at the criterion maximum");
  });
  it("rejects scores outside the criterion or with three decimals", () => {
    expect(levelErrors([level("Low", 0, 2), level("High", 3, 5.5)], 5)).toContain("Level score must be between 0 and the criterion maximum with at most 2 decimal places");
    expect(levelErrors([level("Low", 0.001, 2), level("High", 3, 5)], 5)).toContain("Level score must be between 0 and the criterion maximum with at most 2 decimal places");
    expect(levelErrors([level("Low", 2, 1), level("High", 3, 5)], 5)).toContain("Level minimum must not exceed its maximum");
  });
  it("rejects blank and duplicate labels ignoring case", () => {
    expect(levelErrors([level(" ", 0, 2), level("High", 3, 5)], 5)).toContain("Level label is required and must not exceed 100 characters");
    expect(levelErrors([level("Đạt", 0, 2), level("đạt", 3, 5)], 5)).toContain("Level labels must be unique within a criterion");
  });
});

describe("mapLevelsFromApi", () => {
  it("sorts by display order and normalises missing descriptions", () => {
    expect(mapLevelsFromApi([
      { displayOrder: 2, label: "High", minScore: 3, maxScore: 5, description: null },
      { displayOrder: 1, label: "Low", minScore: 0, maxScore: 2.99, description: "Weak" },
    ])).toEqual([{ label: "Low", minScore: 0, maxScore: 2.99, description: "Weak" }, level("High", 3, 5)]);
    expect(mapLevelsFromApi(undefined)).toEqual([]);
    expect(mapLevelsFromApi(null)).toEqual([]);
  });
});
