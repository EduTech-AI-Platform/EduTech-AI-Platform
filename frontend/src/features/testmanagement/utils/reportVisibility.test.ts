import { expect, it } from "vitest";
import { describePolicyRule, newPolicyRule, policyRuleErrors, visibilityModes } from "./exam-policy.utils";

it("does not offer or accept manual release in new configurations", () => {
  expect(visibilityModes).not.toHaveProperty("MANUAL");
  expect(newPolicyRule("SCORE_VISIBILITY").config).toEqual({ mode: "AFTER_SUBMIT" });
  expect(newPolicyRule("ANSWER_VISIBILITY").config).toEqual({ mode: "AFTER_SUBMIT" });
  expect(policyRuleErrors({ type: "ANSWER_VISIBILITY", config: { mode: "MANUAL" } })).toHaveProperty("mode");
});

it("keeps historical manual release readable and hidden", () => {
  expect(describePolicyRule({ type: "SCORE_VISIBILITY", config: { mode: "MANUAL" } }))
    .toBe("Not released (historical configuration)");
});
