import { describe, expect, it } from "vitest";
import type { PolicyRule } from "../types/exam-policy";
import { newPolicyRule, policyRuleErrors, validatePolicyRules } from "./exam-policy.utils";
import { normalizeAccessPolicyRules, normalizePolicyNetwork } from "./policy-access.utils";

describe("literal networks in Policy configuration", () => {
  it.each(["1\n.2.3.4", "2001\n:db8::1"])("rejects whitespace inside %s", (network) => {
    expect(normalizePolicyNetwork(network)).toBeUndefined();
  });
  it.each(["0.0.0.0/0", "255.255.255.255/32", "::/0", "2001:db8::/128", "::1", "1:2:3:4:5:6:7:8", "::ffff:192.0.2.1/128"])("accepts %s", (network) => {
    expect(normalizePolicyNetwork(network)).toBeTruthy();
    expect(policyRuleErrors({ type: "IP_RESTRICTION", config: { allowedNetworks: [network] } })).toEqual({});
  });
  it.each(["", " ", "localhost", "example.com", "*.example.com", "127.1", "01.2.3.4", "256.0.0.1", "1.2.3.4:80", "1.2.3.4/33", "1.2.3.4/-1", "1.2.3.4/01", "1.2.3.4/", "1.2.3.4/24/1", "2001:db8::/129", "fe80::1%eth0", "[::1]", "1:2:3", "1:2:3:4:5:6:7:8:9", "1:2:3:4:5:6:7::8", "1:::2", "1::2::3", "gggg::1", "::ffff:999.0.0.1", ":192.0.2.1"])("rejects %s", (network) => {
    expect(normalizePolicyNetwork(network)).toBeUndefined();
    expect(policyRuleErrors({ type: "IP_RESTRICTION", config: { allowedNetworks: [network] } }).allowedNetworks).toBeTruthy();
  });
  it("normalizes network sets at submission without changing editor input or agreement text", () => {
    const rules: PolicyRule[] = [
      { type: "IP_RESTRICTION", config: { allowedNetworks: [" 2001:DB8::1 ", "10.0.0.0/24", "", "2001:0db8:0:0:0:0:0:1"] } },
      { type: "CANDIDATE_AGREEMENT", config: { text: "  I agree.\n<b>Plain text</b>  " } },
    ];
    const before = structuredClone(rules);
    expect(validatePolicyRules(rules)).toBeNull();
    expect(normalizeAccessPolicyRules(rules)).toEqual([
      { type: "IP_RESTRICTION", config: { allowedNetworks: ["10.0.0.0/24", "2001:db8:0:0:0:0:0:1"] } }, rules[1],
    ]);
    expect(rules).toEqual(before);
    expect(normalizePolicyNetwork("::ffff:192.0.2.1/128")).toBe("0:0:0:0:0:ffff:c000:201/128");
  });
  it("requires configuration when enabled and rejects extra fields", () => {
    for (const type of ["IP_RESTRICTION", "CANDIDATE_AGREEMENT"] as const) {
      expect(validatePolicyRules([newPolicyRule(type)])).toBeTruthy();
      expect(policyRuleErrors({ type, config: null }).config).toBeTruthy();
      expect(policyRuleErrors({ type, config: { extra: true } }).config).toBeTruthy();
      expect(validatePolicyRules([newPolicyRule(type), newPolicyRule(type)])).toContain("only be selected once");
    }
    expect(policyRuleErrors({ type: "CANDIDATE_AGREEMENT", config: { text: " \n\t" } }).text).toBeTruthy();
    expect(policyRuleErrors({ type: "CANDIDATE_AGREEMENT", config: { text: true } }).text).toBeTruthy();
    expect(validatePolicyRules([])).toBeNull();
  });
});
