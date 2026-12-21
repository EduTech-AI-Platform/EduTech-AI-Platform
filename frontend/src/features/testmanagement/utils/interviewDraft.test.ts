import { afterEach, expect, it } from "vitest";
import { clearInterviewDraft, readInterviewDraft, saveInterviewDraft } from "./interviewDraft";

afterEach(() => { sessionStorage.clear(); localStorage.clear(); });

it("keeps drafts isolated by account and form", () => {
  sessionStorage.setItem("email", "one@example.com");
  expect(saveInterviewDraft("schedule-create", { name: "First" })).toBe(true);
  expect(readInterviewDraft("template-create", { name: "" }).name).toBe("");
  sessionStorage.setItem("email", "two@example.com");
  expect(readInterviewDraft("schedule-create", { name: "" }).name).toBe("");
  sessionStorage.setItem("email", "one@example.com");
  expect(readInterviewDraft("schedule-create", { name: "" }).name).toBe("First");
  clearInterviewDraft("schedule-create");
  expect(readInterviewDraft("schedule-create", { name: "" }).name).toBe("");
});

it("ignores damaged data and works without an authenticated account", () => {
  expect(saveInterviewDraft("schedule-create", { name: "First" })).toBe(false);
  sessionStorage.setItem("email", "one@example.com");
  sessionStorage.setItem("interview-draft:v1:one@example.com:schedule-create", "invalid json");
  expect(readInterviewDraft("schedule-create", { name: "" })).toEqual({ name: "" });
});
