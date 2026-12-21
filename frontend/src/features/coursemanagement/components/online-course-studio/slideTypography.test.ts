import { describe, expect, it } from "vitest";
import {
  computeTableColumnPcts,
  fitCalloutTypography,
  fitCardTypography,
  fitTableTypography,
  fitTitleFontSize,
  harmonizeCardTypography,
  resolveReferenceBodyPt,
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

  it("keeps card footerPt equal to bodyPt", () => {
    const fitted = fitCardTypography(
      220,
      200,
      true,
      true,
      "Component Lifecycle",
      "Hooks run in deterministic order during change detection.",
      "ngOnInit -> ngOnDestroy",
      1,
    );
    expect(fitted.footerPt).toBe(fitted.bodyPt);
  });

  it("harmonizes sibling card fonts within the same height tier", () => {
    const sparse = fitCardTypography(200, 190, true, false, "A", "Short text.", "", 1);
    const dense = fitCardTypography(
      200,
      190,
      true,
      false,
      "B",
      "Much longer explanation spanning several lines inside the sibling card box so it shrinks.",
      "",
      1,
    );
    expect(sparse.bodyPt).toBeGreaterThan(dense.bodyPt);

    const harmonized = harmonizeCardTypography([
      { id: "0", boxH: 190, fonts: sparse },
      { id: "1", boxH: 190, fonts: dense },
    ]);
    expect(harmonized.get("0")?.bodyPt).toBe(dense.bodyPt);
    expect(harmonized.get("1")?.bodyPt).toBe(dense.bodyPt);
  });

  it("renders inline callout typography at targetBodyPt with 12.5pt floor", () => {
    const refBody = resolveReferenceBodyPt(
      [
        { headingPt: 17, bodyPt: 14.5, footerPt: 14.5, badgePt: 12 },
        { headingPt: 16, bodyPt: 13.5, footerPt: 13.5, badgePt: 11.5 },
      ],
      1,
    );
    expect(refBody).toBe(14.5);

    const callout = fitCalloutTypography(
      820,
      54,
      "Key Takeaway",
      "Signals keep state updates predictable without Zone.js overhead.",
      1,
      refBody,
    );
    expect(callout.bodyPt).toBeGreaterThanOrEqual(12.5);
    expect(callout.bodyPt).toBeLessThanOrEqual(refBody);
    expect(callout.headingPt).toBeGreaterThanOrEqual(callout.bodyPt);
  });
});
