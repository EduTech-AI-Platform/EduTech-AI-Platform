import { describe, expect, it } from "vitest";
import { codeLimitNotice, exceedsCodeLimit } from "./codeLimit";

const MAX = 100;

describe("exceedsCodeLimit", () => {
  it("never blocks when there is no limit", () => {
    expect(exceedsCodeLimit(0, 1_000_000, undefined)).toBe(false);
  });

  it("allows edits that stay within the limit", () => {
    expect(exceedsCodeLimit(10, MAX, MAX)).toBe(false);
  });

  it("blocks an edit that would pass the limit", () => {
    expect(exceedsCodeLimit(90, MAX + 1, MAX)).toBe(true);
  });

  it("blocks a paste far beyond the limit", () => {
    expect(exceedsCodeLimit(0, MAX * 10, MAX)).toBe(true);
  });

  it("lets the candidate delete from text that is already too long", () => {
    expect(exceedsCodeLimit(MAX + 50, MAX + 40, MAX)).toBe(false);
  });

  it("still blocks growth of text that is already too long", () => {
    expect(exceedsCodeLimit(MAX + 50, MAX + 51, MAX)).toBe(true);
  });
});

describe("codeLimitNotice", () => {
  it("names the limit", () => {
    expect(codeLimitNotice(100_000)).toContain("100,000");
  });
});
