import { describe, expect, it } from "vitest";
import { withReviewNavigation } from "./review-navigation";

const groups = [{ id: "assessment", name: "Assessment", modules: [
  { id: "assessment", title: "Assessment", url: "/assessment", icon: "menu" },
  { id: "manager", title: "Review management", url: "/peer-reviews/assignments", icon: "menu" },
  { id: "learner", title: "Assigned reviews", url: "/peer-reviews/my-assignments", icon: "menu" },
] }];
const urlsFor = (role: string | null) => withReviewNavigation(groups, role).flatMap(group => group.modules.map(module => module.url));
describe("review navigation role visibility", () => {
  it("shows learner reviews only to student even if server supplies both menus", () => {
    expect(urlsFor("STUDENT")).toEqual(["/assessment", "/peer-reviews/my-assignments"]);
  });
  it("shows management only to teacher without duplicating backend menu", () => {
    expect(urlsFor("TEACHER")).toEqual(["/assessment", "/peer-reviews/assignments"]);
  });
  it("hides both destinations for admin or missing role", () => {
    expect(urlsFor("ADMIN")).toEqual(["/assessment"]);
    expect(urlsFor(null)).toEqual(["/assessment"]);
  });
  it("adds the correct missing destination for each role", () => {
    expect(withReviewNavigation([], "TEACHER")[0].modules[0].url).toBe("/peer-reviews/assignments");
    expect(withReviewNavigation([], "STUDENT")[0].modules[0].url).toBe("/peer-reviews/my-assignments");
    expect(withReviewNavigation([], "ADMIN")).toEqual([]);
  });
});
