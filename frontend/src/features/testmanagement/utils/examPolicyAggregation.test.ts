import { describe, expect, it } from "vitest";
import type { PolicyRule } from "@/features/testmanagement/types/exam-policy";
import {
  allowsSeveralAttempts,
  describePolicyRule,
  policyRuleErrors,
  validatePolicyRules,
  withoutUnusedAggregation,
} from "@/features/testmanagement/utils/exam-policy.utils";

const attempts = (maxAttempts: number): PolicyRule => ({ type: "ATTEMPT_LIMIT", config: { maxAttempts } });
const aggregation = (mode: string): PolicyRule => ({ type: "SCORE_AGGREGATION", config: { mode } });

describe("score across attempts", () => {
  it("is asked only when more than one attempt is allowed", () => {
    expect(allowsSeveralAttempts([attempts(2)])).toBe(true);
    expect(allowsSeveralAttempts([attempts(1)])).toBe(false);
    expect(allowsSeveralAttempts([])).toBe(false);
  });

  it("is dropped when the attempt limit goes back to one", () => {
    expect(withoutUnusedAggregation([attempts(1), aggregation("HIGHEST")])).toEqual([attempts(1)]);
    expect(withoutUnusedAggregation([attempts(3), aggregation("HIGHEST")])).toEqual([attempts(3), aggregation("HIGHEST")]);
  });

  it("must be chosen once several attempts are allowed", () => {
    expect(validatePolicyRules([attempts(3)])).toBe(
      "Score across attempts: choose how the score is taken when there are several attempts.",
    );
    expect(validatePolicyRules([attempts(3), aggregation("AVERAGE")])).toBeNull();
    expect(validatePolicyRules([attempts(1)])).toBeNull();
  });

  it("only accepts the known modes", () => {
    expect(policyRuleErrors(aggregation("BEST_GUESS")).mode).toBeTruthy();
    expect(policyRuleErrors(aggregation("FIRST"))).toEqual({});
    expect(policyRuleErrors({ type: "SCORE_AGGREGATION", config: { mode: "LATEST", extra: 1 } }).config).toBeTruthy();
  });

  it("is described in words", () => {
    expect(describePolicyRule(aggregation("HIGHEST"))).toBe("Highest score");
    expect(describePolicyRule(aggregation("AVERAGE"))).toBe("Average of all attempts");
  });
});
