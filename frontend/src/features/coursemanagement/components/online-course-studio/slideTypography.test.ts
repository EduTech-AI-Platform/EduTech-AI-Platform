import { describe, expect, it } from "vitest";
import {
  computeTableColumnPcts,
  fitCardTypography,
  fitTableTypography,
  fitTitleFontSize,
} from "./slideTypography";

describe("slideTypography", () => {
  it("gives tall sparse 4-column cards larger typography than short dense narrow cards", () => {
    const tallSparse = fitCardTypography(
      186,
      250,
      true,
      true,
      "Data Binding",
      "4 co che dong bo giua TypeScript va giao dien DOM.",
      "Interpolation & Event",
      1,
    );
    const shortDense = fitCardTypography(
      155,
      110,
      true,
      true,
      "Architecture",
      "Very detailed dense explanation wrapping across multiple lines inside a compact box.",
      "",
      1,
    );

    expect(tallSparse.bodyPt).toBeGreaterThanOrEqual(14.5);
    expect(tallSparse.bodyPt).toBeGreaterThan(shortDense.bodyPt);
  });

  it("allocates wider column percentages to longer content columns", () => {
    const pcts = computeTableColumnPcts(
      ["Key", "Legacy *ngIf", "Modern @if"],
      [
        ["Module", "Can import CommonModule vao module", "Khong can import"],
        ["Else", "Dung ng-template phuc tap", "Viet truc tiep @else"],
      ],
    );
    expect(pcts).toHaveLength(3);
    expect(pcts[1]).toBeGreaterThan(pcts[0]);
    const total = pcts.reduce((a, b) => a + b, 0);
    expect(Math.round(total)).toBe(100);
  });

  it("shrinks long slide title when titleBox is constrained by header logo", () => {
    const shortFit = fitTitleFontSize(720, 62, "Angular Syntax", 28);
    const longFit = fitTitleFontSize(
      700,
      62,
      "Built-in Control Flow: Vong Lap @for & Re Nhanh @switch Trong Angular Hien Dai",
      28,
    );
    expect(shortFit).toBe(28);
    expect(longFit).toBeLessThan(28);
  });

  it("fits multi-row table typography inside box bounds", () => {
    const tableFonts = fitTableTypography(
      400,
      240,
      ["Tieu Chi", "Legacy *ngIf", "Modern @if"],
      [
        ["Can Module?", "Co (CommonModule)", "Khong (Built-in)"],
        ["Nhanh Else", "Can <ng-template>", "Viet truc tiep @else"],
        ["Type Checking", "Kha han che", "Type Narrowing tot"],
      ],
      1,
    );
    expect(tableFonts.cellPt).toBeGreaterThanOrEqual(10);
    expect(tableFonts.headerPt).toBeGreaterThanOrEqual(tableFonts.cellPt);
  });
});
