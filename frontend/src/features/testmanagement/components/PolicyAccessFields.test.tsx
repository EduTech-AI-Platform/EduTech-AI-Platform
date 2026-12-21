import { useState } from "react";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { PolicyRule, PolicyVersion } from "../types/exam-policy";
import { PolicyRulesEditor } from "./PolicyRulesEditor";
import { PolicyConfigurationSummary } from "./PolicyConfigurationSummary";
import { validatePolicyRules } from "../utils/exam-policy.utils";

afterEach(cleanup);

function Editor() {
  const [rules, setRules] = useState<PolicyRule[]>([]);
  return <><PolicyRulesEditor value={rules} onChange={setRules} /><button disabled={!!validatePolicyRules(rules)}>Save configuration</button></>;
}

describe("optional Policy access configuration", () => {
  it("leaves missing rules off without mutating a legacy policy", () => {
    const onChange = vi.fn();
    const old: PolicyRule[] = [{ type: "ATTEMPT_LIMIT", config: { maxAttempts: 1 } }];
    render(<PolicyRulesEditor value={old} onChange={onChange} />);
    for (const name of ["IP restriction", "Candidate agreement"]) expect(screen.getByRole("switch", { name })).not.toBeChecked();
    expect(onChange).not.toHaveBeenCalled();
    expect(old).toHaveLength(1);
    expect(screen.getByText(/Interview candidates must connect from an allowed network/)).toHaveTextContent("Assessment IP checks are not enforced yet");
    expect(screen.getByText(/Interview candidates are asked to accept this agreement/)).toBeInTheDocument();
  });
  it("validates enabled fields and removes them independently when switched off", () => {
    render(<Editor />);
    fireEvent.click(screen.getByRole("switch", { name: "IP restriction" }));
    expect(screen.getByRole("button", { name: "Save configuration" })).toBeDisabled();
    fireEvent.change(screen.getByLabelText("Allowed IP addresses and networks"), { target: { value: "example.com" } });
    expect(screen.getByRole("alert")).toHaveTextContent("Hostnames");
    fireEvent.change(screen.getByLabelText("Allowed IP addresses and networks"), { target: { value: "192.0.2.0/24\n2001:db8::/32\n" } });
    expect(screen.getByLabelText("Allowed IP addresses and networks")).toHaveValue("192.0.2.0/24\n2001:db8::/32\n");
    expect(screen.getByRole("button", { name: "Save configuration" })).toBeEnabled();
    fireEvent.click(screen.getByRole("switch", { name: "Candidate agreement" }));
    expect(screen.getByRole("button", { name: "Save configuration" })).toBeDisabled();
    fireEvent.change(screen.getByLabelText("Agreement text"), { target: { value: "I agree.\n<b>Plain text</b>" } });
    expect(screen.getByRole("button", { name: "Save configuration" })).toBeEnabled();
    fireEvent.click(screen.getByRole("switch", { name: "IP restriction" }));
    expect(screen.queryByLabelText("Allowed IP addresses and networks")).not.toBeInTheDocument();
    expect(screen.getByLabelText("Agreement text")).toHaveValue("I agree.\n<b>Plain text</b>");
    fireEvent.click(screen.getByRole("switch", { name: "Candidate agreement" }));
    expect(screen.queryByLabelText("Agreement text")).not.toBeInTheDocument();
  });
  it("keeps controls read only and renders agreement markup as text in a sealed summary", () => {
    const rules: PolicyRule[] = [{ type: "IP_RESTRICTION", config: { allowedNetworks: ["192.0.2.0/24"] } },
      { type: "CANDIDATE_AGREEMENT", config: { text: '<img src="x" onerror="alert(1)">\nI agree.' } }];
    const onChange = vi.fn();
    const view = render(<PolicyRulesEditor value={rules} onChange={onChange} disabled />);
    expect(screen.getByRole("switch", { name: "IP restriction" })).toBeDisabled();
    expect(screen.getByRole("switch", { name: "Candidate agreement" })).toBeDisabled();
    expect(screen.getByLabelText("Allowed IP addresses and networks")).toBeDisabled();
    expect(screen.getByLabelText("Agreement text")).toBeDisabled();
    expect(onChange).not.toHaveBeenCalled();
    const version: PolicyVersion = { id: "version", policyId: "policy", revisionNumber: 1, version: 1, state: "SEALED", rules };
    view.rerender(<PolicyConfigurationSummary version={version} />);
    expect(screen.getByText(/<img src="x" onerror="alert\(1\)">/)).toHaveTextContent("I agree.");
    expect(view.container.querySelector("img")).toBeNull();
    expect(screen.getByText(/IP checks are not enforced/)).toHaveTextContent("192.0.2.0/24");
  });
});
