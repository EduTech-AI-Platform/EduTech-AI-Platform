import { describe, expect, it } from "vitest";
import {
  MAX_ASSESSMENT_DURATION_MINUTES,
  MIN_ASSESSMENT_DURATION_MINUTES,
  isValidDuration,
} from "./assessment.utils";

describe("isValidDuration", () => {
  it("accepts the boundaries of the range", () => {
    expect(isValidDuration(MIN_ASSESSMENT_DURATION_MINUTES)).toBe(true);
    expect(isValidDuration(MAX_ASSESSMENT_DURATION_MINUTES)).toBe(true);
  });

  it("refuses zero, negatives and anything above the maximum", () => {
    expect(isValidDuration(0)).toBe(false);
    expect(isValidDuration(-5)).toBe(false);
    expect(isValidDuration(MAX_ASSESSMENT_DURATION_MINUTES + 1)).toBe(false);
    expect(isValidDuration(Number.MAX_SAFE_INTEGER)).toBe(false);
  });

  it("refuses fractions and NaN", () => {
    expect(isValidDuration(30.5)).toBe(false);
    expect(isValidDuration(Number.NaN)).toBe(false);
  });
});
