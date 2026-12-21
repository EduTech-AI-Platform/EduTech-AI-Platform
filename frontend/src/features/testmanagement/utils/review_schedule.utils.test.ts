import { describe, expect, it } from "vitest";
import { reviewDateTimeMinimum, validateReviewSchedule } from "./review_schedule.utils";

const now = new Date("2026-11-03T11:37:30").getTime();
describe("Review schedule validation", () => {
  it("allows blank dates for immediate opening and no deadline", () => {
    expect(validateReviewSchedule("", "", undefined, now)).toEqual({ openingError: undefined, deadlineError: undefined });
  });
  it("rejects past opening and end dates independently", () => {
    const errors = validateReviewSchedule("2026-10-26T11:37", "2026-10-27T11:37", undefined, now);
    expect(errors.openingError).toContain("Opening date must be in the future");
    expect(errors.deadlineError).toBe("End date must be in the future.");
  });
  it.each(["2026-02-30T10:00", "2026-13-01T10:00", "0000-01-01T10:00", "invalid"])("rejects invalid calendar input %s", value => {
    expect(validateReviewSchedule(value, value, undefined, now)).toEqual({
      openingError: "Enter a valid opening date and time.", deadlineError: "Enter a valid end date and time.",
    });
  });
  it.each(["2026-11-04T11:00", "2026-11-04T10:59"])("rejects end <= opening: %s", end => {
    expect(validateReviewSchedule("2026-11-04T11:00", end, undefined, now).deadlineError).toBe("End date must be after the opening date.");
  });
  it("accepts valid future times and leap-day dates", () => {
    expect(validateReviewSchedule("2028-02-29T10:00", "2028-02-29T10:01", undefined, now)).toEqual({ openingError: undefined, deadlineError: undefined });
  });
  it("preserves an existing past opening but rejects a newly backdated opening", () => {
    const saved = "2026-11-01T10:00";
    expect(validateReviewSchedule(saved, "2026-11-04T12:00", saved, now).openingError).toBeUndefined();
    expect(validateReviewSchedule("2026-11-02T10:00", "", saved, now).openingError).toBeDefined();
  });
  it("checks the time again after the form has been left open", () => {
    expect(validateReviewSchedule("", "2026-11-03T11:38", undefined, now).deadlineError).toBeUndefined();
    expect(validateReviewSchedule("", "2026-11-03T11:38", undefined, now + 60000).deadlineError).toBeDefined();
    expect(reviewDateTimeMinimum(undefined, now)).toBe("2026-11-03T11:38");
    expect(reviewDateTimeMinimum("2026-11-04T12:00", now)).toBe("2026-11-04T12:01");
  });
});
