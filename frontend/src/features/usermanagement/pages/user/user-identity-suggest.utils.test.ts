import { describe, expect, it } from "vitest";
import { nextCollisionSafeAccount, suggestAccountFromName } from "./user-identity-suggest.utils";

describe("account suggestions", () => {
  it("derives normalized lowercase account from Vietnamese full names including đ/Đ", () => {
    expect(suggestAccountFromName("An", "Nguyễn Văn")).toBe("an.nv");
    expect(suggestAccountFromName("Đức", "Đỗ Minh")).toBe("duc.dm");
    expect(suggestAccountFromName("Khoa", "")).toBe("khoa");
    expect(suggestAccountFromName("  ", "  ")).toBe("");
  });

  it("uses ASCII alphanumeric tokens and ignores extra whitespace and punctuation", () => {
    expect(suggestAccountFromName("  ÁN  Bình! ", " Nguyễn--Văn 2 ")).toBe("an.nv2");
    expect(suggestAccountFromName("A\u0301n", "Đỗ")).toBe("an.d");
    expect(suggestAccountFromName("!!!", "Nguyễn Văn")).toBe("");
    expect(suggestAccountFromName("An", "!!!")).toBe("an");
  });

  it("caps suggestions at 100 characters", () => {
    expect(suggestAccountFromName("a".repeat(110), "Nguyễn")).toBe("a".repeat(100));
  });

  it("appends deterministic numeric suffix when suggested account is taken", () => {
    expect(nextCollisionSafeAccount("an.nv", 1)).toBe("an.nv1");
    expect(nextCollisionSafeAccount("an.nv", 2)).toBe("an.nv2");
    expect(nextCollisionSafeAccount("an.nv")).toBe("an.nv1");
  });
});

it("reserves space for collision suffix", () => { expect(nextCollisionSafeAccount("a".repeat(100),12)).toBe("a".repeat(98)+"12"); });
