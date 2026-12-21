import { describe, expect, it } from "vitest";
import type { PolicyRule } from "../types/exam-policy";
import { configurablePolicyRules, describePolicyRule, newPolicyRule, policyRuleErrors, validatePolicyRules } from "./exam-policy.utils";

const recording = (config: PolicyRule["config"]): PolicyRule => ({ type: "INTERVIEW_RECORDING", config });

describe("interview recording policy validation", () => {
  it.each([[false, false], [true, false], [false, true], [true, true]])(
    "accepts independent video=%s audio=%s settings", (video, audio) => {
      expect(validatePolicyRules([recording({ saveVideoRecording: video, saveAudioRecording: audio,
        compressAfterDays: video || audio ? 7 : null })])).toBeNull();
    });

  it.each([undefined, null, 0, -1, 1.5, "7", true, 2147483648, Infinity, NaN])(
    "rejects invalid days %s when either recording is enabled", (days) => {
      for (const [video, audio] of [[true, false], [false, true]]) {
        const config: NonNullable<PolicyRule["config"]> = { saveVideoRecording: video, saveAudioRecording: audio };
        if (days !== undefined) config.compressAfterDays = days;
        expect(policyRuleErrors(recording(config)).compressAfterDays).toBeTruthy();
      }
    });

  it("allows missing days for disabled recordings, but validates supplied days", () => {
    expect(policyRuleErrors(recording({ saveVideoRecording: false, saveAudioRecording: false }))).toEqual({});
    expect(policyRuleErrors(recording({ saveVideoRecording: false, saveAudioRecording: false, compressAfterDays: 0 })).compressAfterDays).toBeTruthy();
    expect(policyRuleErrors(recording({ saveVideoRecording: true, saveAudioRecording: true, compressAfterDays: 2147483647 }))).toEqual({});
  });

  it("requires actual booleans and rejects unknown fields or duplicates", () => {
    expect(policyRuleErrors(recording({ saveVideoRecording: "true", saveAudioRecording: 0 })).saveVideoRecording).toBeTruthy();
    expect(policyRuleErrors(recording({ saveVideoRecording: false })).saveAudioRecording).toBeTruthy();
    expect(policyRuleErrors(recording({ saveVideoRecording: false, saveAudioRecording: false, other: 1 })).config).toBeTruthy();
    expect(policyRuleErrors(recording(null)).config).toBeTruthy();
    expect(validatePolicyRules([newPolicyRule("INTERVIEW_RECORDING"), newPolicyRule("INTERVIEW_RECORDING")])).toContain("only be selected once");
  });

  it("keeps old policies unchanged and includes recordings in API rule filtering", () => {
    const old: PolicyRule[] = [{ type: "ATTEMPT_LIMIT", config: { maxAttempts: 1 } }];
    expect(validatePolicyRules(old)).toBeNull();
    expect(configurablePolicyRules(old)).toEqual(old);
    const rule = newPolicyRule("INTERVIEW_RECORDING");
    expect(configurablePolicyRules([...old, rule])).toEqual([...old, rule]);
    expect(describePolicyRule(rule)).toBe("Video: off; audio: off");
    expect(describePolicyRule(recording({ saveVideoRecording: true, saveAudioRecording: false, compressAfterDays: 3 })))
      .toBe("Video: on; audio: off; lossless storage compression after 3 day(s)");
  });
});
