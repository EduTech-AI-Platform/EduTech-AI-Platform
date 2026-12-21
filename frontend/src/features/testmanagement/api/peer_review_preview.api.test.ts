import { describe, expect, it } from "vitest";
import { createReviewAssignmentPreviewGateway } from "./peer_review_preview.api";
const ID = "java-oop-peer-alice";
const FUTURE = "2030-12-01T00:00:00Z";
describe("Assignment management preview", () => {
  it("allows repeated deadline changes and retries without overwriting concurrent changes", async () => {
    const gateway = createReviewAssignmentPreviewGateway();
    expect((await gateway.updateDeadline({ assessmentId: "java-oop", type: "PEER", expectedVersion: 0, dueAt: FUTURE }))[0].configurationVersion).toBe(1);
    expect((await gateway.updateDeadline({ assessmentId: "java-oop", type: "PEER", expectedVersion: 0, dueAt: FUTURE }))[0].configurationVersion).toBe(1);
    await expect(gateway.updateDeadline({ assessmentId: "java-oop", type: "PEER", expectedVersion: 0, dueAt: null })).rejects.toThrow("has changed");
    expect((await gateway.updateDeadline({ assessmentId: "java-oop", type: "PEER", expectedVersion: 1, dueAt: null }))[0].configurationVersion).toBe(2);
  });
  it("retains cancelled rows and makes cancellation idempotent", async () => {
    const gateway = createReviewAssignmentPreviewGateway();
    const before = (await gateway.load()).assignments["java-oop"][0];
    const cancelled = await gateway.cancel("java-oop", "PEER", 0);
    expect(cancelled.every(row => row.status === "CANCELLED")).toBe(true);
    expect(await gateway.cancel("java-oop", "PEER", 0)).toEqual(cancelled);
    expect(cancelled[0].rubricId).toBe(before.rubricId);
    await expect(gateway.updateDeadline({ assessmentId: "java-oop", type: "PEER", expectedVersion: 1, dueAt: FUTURE })).rejects.toThrow("cancelled");
  });
  it("cancels the assessment/type including saved scores while preserving SELF and another assessment", async () => {
    const gateway = createReviewAssignmentPreviewGateway({ [ID]: 1, "java-oop-peer-bob": 3 });
    expect((await gateway.updateDeadline({ assessmentId: "java-oop", type: "PEER", expectedVersion: 0, dueAt: FUTURE })).find(row => row.assignmentId === ID)?.reviewedAnswers).toBe(1);
    const input = { assessmentId: "java-oop", rubricId: "java-rubric", versionNumber: 1, dueAt: null };
    await gateway.allocate({ ...input, type: "SELF" });
    await gateway.allocate({ ...input, assessmentId: "java-practice", type: "PEER" });
    await gateway.cancel("java-oop", "PEER", 1); // Common deadline and cancellation share the configuration version.
    const rows = (await gateway.load()).assignments["java-oop"];
    expect(rows.filter(row => row.status === "CANCELLED")).toHaveLength(2);
    expect(rows.filter(row => row.status !== "CANCELLED")).toHaveLength(2);
    expect((await gateway.load()).assignments["java-practice"].every(row => row.status === "ASSIGNED")).toBe(true);
    expect(rows.find(row => row.assignmentId === ID)).toMatchObject({ reviewedAnswers: 1, versionNumber: 1 });
    expect(rows.find(row => row.assignmentId === "java-oop-peer-bob")).toMatchObject({ reviewedAnswers: 3, status: "CANCELLED" });
  });
  it("updates pending deadlines together while retaining completed history and other scopes", async () => {
    const gateway = createReviewAssignmentPreviewGateway({ "java-oop-peer-bob": 3 });
    const input = { assessmentId: "java-oop", rubricId: "java-rubric", versionNumber: 1, dueAt: null };
    await gateway.allocate({ ...input, type: "SELF" });
    await gateway.allocate({ ...input, assessmentId: "java-practice", type: "PEER" });
    const before = (await gateway.load()).assignments;
    const changed = await gateway.updateDeadline({ assessmentId: "java-oop", type: "PEER", expectedVersion: 0, dueAt: FUTURE });
    expect(changed.find(row => row.status === "SUBMITTED")?.dueAt).toBe(before["java-oop"].find(row => row.status === "SUBMITTED")?.dueAt);
    expect(changed.find(row => row.assignmentId === ID)?.dueAt).toBe(FUTURE);
    expect(changed.every(row => row.configurationVersion === 1)).toBe(true);
    const after = (await gateway.load()).assignments;
    expect(after["java-oop"].filter(row => row.type === "SELF")).toEqual(before["java-oop"].filter(row => row.type === "SELF"));
    expect(after["java-practice"]).toEqual(before["java-practice"]);
  });
  it("refuses to change the deadline when every assignment is complete", async () => {
    const gateway = createReviewAssignmentPreviewGateway({ [ID]: 3, "java-oop-peer-bob": 3 });
    await expect(gateway.updateDeadline({ assessmentId: "java-oop", type: "PEER", expectedVersion: 0, dueAt: FUTURE })).rejects.toThrow("All assignments are complete");
    expect((await gateway.load()).assignments["java-oop"].every(row => row.configurationVersion === 0)).toBe(true);
  });

});
