import { describe, expect, it } from "vitest";
import {
  canNavigateNext,
  canNavigatePrev,
  filterSlotsInRange,
  formatDayHeader,
  formatPeriodLabel,
  formatSectionHeader,
  formatToYYYYMMDD,
  getInitialAnchor,
  getMonthRange,
  getWeekNumber,
  getWeekRange,
  groupSlotsByDate,
  parseLocalDate,
  shiftPeriod,
} from "./attendancePeriod";
import type { Slot } from "../api/attendance.api";

describe("attendancePeriod utils", () => {
  describe("parseLocalDate and formatToYYYYMMDD", () => {
    it("parses and formats YYYY-MM-DD correctly in local time", () => {
      const d = parseLocalDate("2026-11-02");
      expect(d.getFullYear()).toBe(2026);
      expect(d.getMonth()).toBe(10); // 0-indexed: 10 = Nov
      expect(d.getDate()).toBe(2);
      expect(formatToYYYYMMDD(d)).toBe("2026-11-02");
    });
  });

  describe("getWeekRange", () => {
    it("calculates Monday to Sunday for a weekday (e.g. Wednesday 2026-11-04)", () => {
      const range = getWeekRange("2026-11-04");
      expect(range.startDate).toBe("2026-11-02"); // Monday
      expect(range.endDate).toBe("2026-11-08");   // Sunday
    });

    it("calculates Monday to Sunday when date is Monday itself", () => {
      const range = getWeekRange("2026-11-02");
      expect(range.startDate).toBe("2026-11-02");
      expect(range.endDate).toBe("2026-11-08");
    });

    it("calculates Monday to Sunday when date is Sunday", () => {
      const range = getWeekRange("2026-11-08");
      expect(range.startDate).toBe("2026-11-02");
      expect(range.endDate).toBe("2026-11-08");
    });

    it("handles month/year boundary correctly", () => {
      // 2026-12-30 is Wednesday. Monday is 2026-12-28, Sunday is 2027-01-03
      const range = getWeekRange("2026-12-30");
      expect(range.startDate).toBe("2026-12-28");
      expect(range.endDate).toBe("2027-01-03");
    });
  });

  describe("getMonthRange", () => {
    it("calculates 1st to last day of month for 30-day month (Nov 2026)", () => {
      const range = getMonthRange("2026-11-15");
      expect(range.startDate).toBe("2026-11-01");
      expect(range.endDate).toBe("2026-11-30");
    });

    it("calculates 1st to last day of month for 31-day month (Dec 2026)", () => {
      const range = getMonthRange("2026-12-05");
      expect(range.startDate).toBe("2026-12-01");
      expect(range.endDate).toBe("2026-12-31");
    });

    it("handles February in non-leap year (2025)", () => {
      const range = getMonthRange("2025-02-10");
      expect(range.startDate).toBe("2025-02-01");
      expect(range.endDate).toBe("2025-02-28");
    });
  });

  describe("shiftPeriod", () => {
    it("shifts week forward by 7 days", () => {
      const current = { startDate: "2026-11-02", endDate: "2026-11-08" };
      const next = shiftPeriod(current, "week", 1);
      expect(next.startDate).toBe("2026-11-09");
      expect(next.endDate).toBe("2026-11-15");
    });

    it("shifts week backward by 7 days", () => {
      const current = { startDate: "2026-11-09", endDate: "2026-11-15" };
      const prev = shiftPeriod(current, "week", -1);
      expect(prev.startDate).toBe("2026-11-02");
      expect(prev.endDate).toBe("2026-11-08");
    });

    it("shifts month forward by 1 month", () => {
      const current = { startDate: "2026-11-01", endDate: "2026-11-30" };
      const next = shiftPeriod(current, "month", 1);
      expect(next.startDate).toBe("2026-12-01");
      expect(next.endDate).toBe("2026-12-31");
    });

    it("shifts month backward by 1 month", () => {
      const current = { startDate: "2026-12-01", endDate: "2026-12-31" };
      const prev = shiftPeriod(current, "month", -1);
      expect(prev.startDate).toBe("2026-11-01");
      expect(prev.endDate).toBe("2026-11-30");
    });
  });

  describe("getInitialAnchor", () => {
    const mockSlots: Slot[] = [
      { date: "2026-11-02", sectionNo: 1, fromTime: "08:00", toTime: "12:00" },
      { date: "2026-12-25", sectionNo: 2, fromTime: "13:00", toTime: "17:00" },
    ];

    it("returns today when today is inside class schedule", () => {
      expect(getInitialAnchor(mockSlots, "2026-11-15")).toBe("2026-11-15");
    });

    it("returns first slot date when today is before class schedule", () => {
      expect(getInitialAnchor(mockSlots, "2026-10-01")).toBe("2026-11-02");
    });

    it("returns last slot date when today is after class schedule", () => {
      expect(getInitialAnchor(mockSlots, "2027-01-10")).toBe("2026-12-25");
    });
  });

  describe("getWeekNumber", () => {
    it("returns Week 1 for the week containing the first slot", () => {
      expect(getWeekNumber("2026-11-02", "2026-11-04")).toBe(1);
    });

    it("returns Week 2 for the subsequent week", () => {
      expect(getWeekNumber("2026-11-09", "2026-11-04")).toBe(2);
    });

    it("returns Week 8 for 7 weeks after first slot", () => {
      expect(getWeekNumber("2026-12-21", "2026-11-04")).toBe(8);
    });
  });

  describe("formatPeriodLabel", () => {
    it("formats week label with (Week N)", () => {
      const label = formatPeriodLabel(
        { startDate: "2026-11-02", endDate: "2026-11-08" },
        "week",
        1
      );
      expect(label).toBe("02 Nov 2026 – 08 Nov 2026 (Week 1)");
    });

    it("formats month label as 'MMM YYYY'", () => {
      const label = formatPeriodLabel(
        { startDate: "2026-11-01", endDate: "2026-11-30" },
        "month"
      );
      expect(label).toBe("Nov 2026");
    });

    it("formats full course label as 'Full course'", () => {
      const label = formatPeriodLabel(
        { startDate: "2026-11-01", endDate: "2026-12-31" },
        "full"
      );
      expect(label).toBe("Full course");
    });
  });

  describe("formatDayHeader and formatSectionHeader", () => {
    it("formats day header with Day name and DD/MM", () => {
      expect(formatDayHeader("2026-11-02")).toBe("Mon 02/11");
      expect(formatDayHeader("2026-11-03")).toBe("Tue 03/11");
    });

    it("formats section headers", () => {
      expect(formatSectionHeader(1)).toBe("Morning");
      expect(formatSectionHeader(2)).toBe("Afternoon");
      expect(formatSectionHeader(3)).toBe("Section 3");
    });
  });

  describe("canNavigatePrev and canNavigateNext", () => {
    it("disables prev when at first week/month", () => {
      const firstWeek = { startDate: "2026-11-02", endDate: "2026-11-08" };
      expect(canNavigatePrev(firstWeek, "week", "2026-11-04")).toBe(false);

      const secondWeek = { startDate: "2026-11-09", endDate: "2026-11-15" };
      expect(canNavigatePrev(secondWeek, "week", "2026-11-04")).toBe(true);
    });

    it("disables next when at last week/month", () => {
      const lastWeek = { startDate: "2026-12-21", endDate: "2026-12-27" };
      expect(canNavigateNext(lastWeek, "week", "2026-12-25")).toBe(false);

      const prevWeek = { startDate: "2026-12-14", endDate: "2026-12-20" };
      expect(canNavigateNext(prevWeek, "week", "2026-12-25")).toBe(true);
    });

    it("returns false in full course mode", () => {
      const range = { startDate: "2026-11-01", endDate: "2026-12-31" };
      expect(canNavigatePrev(range, "full", "2026-11-04")).toBe(false);
      expect(canNavigateNext(range, "full", "2026-12-25")).toBe(false);
    });
  });

  describe("groupSlotsByDate and filterSlotsInRange", () => {
    const slots: Slot[] = [
      { date: "2026-11-02", sectionNo: 1, fromTime: "08:00", toTime: "12:00" },
      { date: "2026-11-02", sectionNo: 2, fromTime: "13:00", toTime: "17:00" },
      { date: "2026-11-03", sectionNo: 1, fromTime: "08:00", toTime: "12:00" },
      { date: "2026-11-10", sectionNo: 1, fromTime: "08:00", toTime: "12:00" },
    ];

    it("filters slots in week range", () => {
      const filtered = filterSlotsInRange(
        slots,
        { startDate: "2026-11-02", endDate: "2026-11-08" },
        "week"
      );
      expect(filtered).toHaveLength(3);
    });

    it("groups slots by date correctly", () => {
      const filtered = filterSlotsInRange(
        slots,
        { startDate: "2026-11-02", endDate: "2026-11-08" },
        "week"
      );
      const groups = groupSlotsByDate(filtered);
      expect(groups).toHaveLength(2);
      expect(groups[0].date).toBe("2026-11-02");
      expect(groups[0].dayLabel).toBe("Mon 02/11");
      expect(groups[0].slots).toHaveLength(2);

      expect(groups[1].date).toBe("2026-11-03");
      expect(groups[1].dayLabel).toBe("Tue 03/11");
      expect(groups[1].slots).toHaveLength(1);
    });
  });
});
