import { describe, it, expect } from "vitest";
import { formatTimeForApi, formatTimeForUi } from "../../api/slot-pattern.api";

describe("Slot Pattern Time Formatting", () => {
  it("formats HH:mm to HH:mm:00 for API", () => {
    expect(formatTimeForApi("08:00")).toBe("08:00:00");
    expect(formatTimeForApi("13:30")).toBe("13:30:00");
  });

  it("leaves HH:mm:ss untouched for API", () => {
    expect(formatTimeForApi("08:00:00")).toBe("08:00:00");
  });

  it("formats HH:mm:ss to HH:mm for UI", () => {
    expect(formatTimeForUi("08:00:00")).toBe("08:00");
    expect(formatTimeForUi("17:30:00")).toBe("17:30");
  });

  it("handles empty or short inputs gracefully", () => {
    expect(formatTimeForUi("")).toBe("");
    expect(formatTimeForApi("")).toBe("00:00:00");
  });
});

describe("Schedule Interval Overlap Detection", () => {
  const checkOverlap = (
    s1: { startTime: string; endTime: string },
    s2: { startTime: string; endTime: string }
  ): boolean => {
    return s1.startTime < s2.endTime && s2.startTime < s1.endTime;
  };

  it("detects overlap when second section starts before first finishes", () => {
    const sec1 = { startTime: "08:00", endTime: "12:00" };
    const sec2 = { startTime: "11:00", endTime: "15:00" };
    expect(checkOverlap(sec1, sec2)).toBe(true);
  });

  it("detects overlap when one section is inside another", () => {
    const sec1 = { startTime: "08:00", endTime: "17:00" };
    const sec2 = { startTime: "10:00", endTime: "12:00" };
    expect(checkOverlap(sec1, sec2)).toBe(true);
  });

  it("allows contiguous sections with zero overlap (back-to-back)", () => {
    const sec1 = { startTime: "08:00", endTime: "12:00" };
    const sec2 = { startTime: "12:00", endTime: "16:00" };
    expect(checkOverlap(sec1, sec2)).toBe(false);
  });

  it("allows distinct separated time sections", () => {
    const sec1 = { startTime: "08:00", endTime: "12:00" };
    const sec2 = { startTime: "13:00", endTime: "17:00" };
    expect(checkOverlap(sec1, sec2)).toBe(false);
  });
});
