import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { clearReviewDraft, hasDraftContent, loadReviewDraft, saveReviewDraft } from "./review_draft_storage";

const draft = { answer1: { criterion1: { score: "3.5", comment: "Clear structure" } } };

describe("review draft storage", () => {
  beforeEach(() => {
    localStorage.clear();
    sessionStorage.clear();
    sessionStorage.setItem("token", "t");
    sessionStorage.setItem("email", "Reviewer@Example.com");
  });
  afterEach(() => {
    localStorage.clear();
    sessionStorage.clear();
  });

  it("restores a saved draft for the same user and assignment", () => {
    saveReviewDraft("assignment-1", draft);
    expect(loadReviewDraft("assignment-1")).toEqual(draft);
    expect(loadReviewDraft("assignment-2")).toEqual({});
  });

  it("keeps drafts of different users apart", () => {
    saveReviewDraft("assignment-1", draft);
    sessionStorage.setItem("email", "someone-else@example.com");
    expect(loadReviewDraft("assignment-1")).toEqual({});
  });

  it("removes empty, expired and malformed drafts", () => {
    saveReviewDraft("assignment-1", draft, 1_000);
    expect(loadReviewDraft("assignment-1", 1_000 + 15 * 24 * 60 * 60 * 1000)).toEqual({});
    saveReviewDraft("assignment-1", draft);
    saveReviewDraft("assignment-1", { answer1: { criterion1: { score: "", comment: "" } } });
    expect(loadReviewDraft("assignment-1")).toEqual({});
    localStorage.setItem("fams-review-draft:v1:reviewer@example.com:assignment-1", JSON.stringify({ savedAt: Date.now(), draft: { a: { b: { score: 1 } } } }));
    expect(loadReviewDraft("assignment-1")).toEqual({});
  });

  it("clears a draft after submit and skips storage when signed out", () => {
    saveReviewDraft("assignment-1", draft);
    clearReviewDraft("assignment-1");
    expect(loadReviewDraft("assignment-1")).toEqual({});
    sessionStorage.clear();
    saveReviewDraft("assignment-1", draft);
    expect(localStorage.length).toBe(0);
    expect(hasDraftContent(draft)).toBe(true);
  });
});
