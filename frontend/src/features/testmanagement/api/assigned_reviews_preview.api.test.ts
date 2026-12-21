import { describe, expect, it } from "vitest";
import { createAssignedReviewsPreviewGateway } from "./assigned_reviews_preview.api";
import { buildScoreBatch, commentError, rubricWeightedAverage, scoreError } from "../utils/review_scoring.utils";
import type { ReviewDraft } from "../types/review_scoring";

const ID = "demo-review-oop";
async function fixture() {
  const gateway = createAssignedReviewsPreviewGateway();
  const form = await gateway.getForm(ID);
  const draft: ReviewDraft = {};
  form.assignment.answers.forEach(answer => {
    draft[answer.id] = Object.fromEntries(answer.rubric.criteria.map(criterion => [criterion.id, { score: String(criterion.maxScore), comment: "Reasoned feedback" }]));
  });
  return { gateway, batch: buildScoreBatch(form.assignment, draft, []) };
}
describe("Preview scoring boundary", () => {
  it("distinguishes missing, zero, decimals and values beyond a criterion maximum", () => {
    ["", " ", "-1", "NaN", "Infinity", "1e1", "5.01", "1.001"].forEach(value => expect(scoreError(value, 5), value).toBeDefined());
    ["0", "0.00", "4,25", "4.25", "5"].forEach(value => expect(scoreError(value, 5), value).toBeUndefined());
  });
  it("does not save any answer when one item in the batch is invalid", async () => {
    const { gateway, batch } = await fixture();
    batch.answers[2].criteria[0].score = 11;
    await expect(gateway.submit(ID, batch)).rejects.toThrow("Invalid criterion score");
    expect((await gateway.getForm(ID)).results).toHaveLength(0);
    expect((await gateway.load()).assignments[0].status).toBe("ASSIGNED");
  });
  it("rejects missing and whitespace-only feedback without saving partial results", async () => {
    const { gateway, batch } = await fixture();
    for (const comment of [null, "", " \n\t"]) {
      batch.answers[1].criteria[0].comment = comment;
      await expect(gateway.submit(ID, batch)).rejects.toThrow("A comment is required");
      expect((await gateway.getForm(ID)).results).toHaveLength(0);
    }
  });
  it("accepts 2000 comment characters and rejects 2001 without partial writes", async () => {
    expect(commentError("a".repeat(2000))).toBeUndefined();
    expect(commentError("a".repeat(2001))).toContain("2000");
    const { gateway, batch } = await fixture();
    batch.answers[0].criteria[0].comment = "a".repeat(2001);
    await expect(gateway.submit(ID, batch)).rejects.toThrow("2000 characters");
    expect((await gateway.getForm(ID)).results).toHaveLength(0);
    batch.answers[0].criteria[0].comment = "a".repeat(2000);
    expect((await gateway.submit(ID, batch)).results[0].criteria[0].comment).toHaveLength(2000);
  });
  it("uses criterion maximum scores as weights without weighting awarded points twice", async () => {
    const gateway = createAssignedReviewsPreviewGateway();
    const { assignment } = await gateway.getForm(ID);
    const draft: ReviewDraft = {};
    expect(rubricWeightedAverage(assignment, draft, [])).toBeUndefined();
    for (const [index, answer] of assignment.answers.entries()) {
      draft[answer.id] = Object.fromEntries(answer.rubric.criteria.map((criterion, position) => [criterion.id, {
        score: String(index === 0 ? [5, 1, 0][position] : [5, 2, 0][position]), comment: "Reasoned feedback",
      }]));
    }
    expect(rubricWeightedAverage(assignment, draft, [])).toBe(6.67);
    draft[assignment.answers[0].id][assignment.answers[0].rubric.criteria[0].id].comment = "";
    expect(rubricWeightedAverage(assignment, draft, [])).toBeUndefined();
  });
  it("accepts identical retry and prevents rewriting submitted results", async () => {
    const { gateway, batch } = await fixture();
    const first = await gateway.submit(ID, batch);
    expect(await gateway.submit(ID, batch)).toEqual(first);
    batch.answers[0].criteria[0].score = 0;
    await expect(gateway.submit(ID, batch)).rejects.toThrow("read-only");
    expect((await gateway.getForm(ID)).results[0].totalScore).toBe(10);
  });
});
