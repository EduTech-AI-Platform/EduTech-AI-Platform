import { describe, it, expect } from "vitest";
import { formatHolidayDate, getHolidayDayOfWeek } from "../../api/holiday.api";

describe("Holiday Date Utilities", () => {
  it("formats YYYY-MM-DD date to DD/MM/YYYY", () => {
    expect(formatHolidayDate("2027-02-16")).toBe("16/02/2027");
    expect(formatHolidayDate("2027-01-01")).toBe("01/01/2027");
    expect(formatHolidayDate("2026-12-25")).toBe("25/12/2026");
  });

  it("handles empty or malformed date gracefully", () => {
    expect(formatHolidayDate("")).toBe("-");
    expect(formatHolidayDate(undefined)).toBe("-");
  });

  it("computes correct localized Day of Week", () => {
    // 2027-02-16 is a Tuesday
    expect(getHolidayDayOfWeek("2027-02-16")).toBe("Tuesday");
    // 2027-01-01 is a Friday
    expect(getHolidayDayOfWeek("2027-01-01")).toBe("Friday");
    // 2027-09-02 is a Thursday
    expect(getHolidayDayOfWeek("2027-09-02")).toBe("Thursday");
  });

  it("handles empty day of week input gracefully", () => {
    expect(getHolidayDayOfWeek("")).toBe("-");
    expect(getHolidayDayOfWeek(undefined)).toBe("-");
  });
});
