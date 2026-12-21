import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { PolicyRuleCatalog } from "../types/exam-policy";
import { PolicyRuleCatalogEditor } from "./PolicyRuleCatalogEditor";
import { PolicyRulesEditor } from "./PolicyRulesEditor";
import { canManagePolicyRules } from "../utils/policy-context.utils";
import type { CurrentAccessDTO } from "@/shared/auth/types/access";

beforeEach(() => vi.stubGlobal("ResizeObserver", class { observe() {} unobserve() {} disconnect() {} }));
afterEach(() => { cleanup(); vi.unstubAllGlobals(); });
const catalog: PolicyRuleCatalog = {
  version: 4, quizRuleTypes: ["ATTEMPT_LIMIT", "SCORE_AGGREGATION", "IP_RESTRICTION"],
  interviewRuleTypes: ["INTERVIEW_RECORDING", "CANDIDATE_AGREEMENT"],
  enforcementSupport: { QUIZ: ["ATTEMPT_LIMIT", "SCORE_AGGREGATION"], INTERVIEW: [] },
};

describe("global Policy rule availability", () => {
  it("uses the server support matrix for recording, IP and agreement independently of availability", () => {
    const supported: PolicyRuleCatalog = { ...catalog, enforcementSupport: { ...catalog.enforcementSupport, INTERVIEW: ["INTERVIEW_RECORDING", "IP_RESTRICTION", "CANDIDATE_AGREEMENT"] } };
    render(<PolicyRuleCatalogEditor initial={supported} onSave={vi.fn()} onReload={vi.fn()} />);
    expect(screen.getAllByText("Interview runtime supported")).toHaveLength(3);
    expect(screen.queryByText(/compression not implemented/)).not.toBeInTheDocument();
  });
  it("saves independent target lists with the expected catalog version", async () => {
    const save = vi.fn().mockResolvedValue({ ...catalog, version: 5 });
    render(<PolicyRuleCatalogEditor initial={catalog} onSave={save} onReload={vi.fn()} />);
    fireEvent.click(screen.getByRole("switch", { name: "IP restriction in INTERVIEW" }));
    fireEvent.click(screen.getByRole("button", { name: "Save rule catalog" }));
    await screen.findByRole("status");
    expect(save).toHaveBeenCalledWith({ expectedVersion: 4, quizRuleTypes: catalog.quizRuleTypes,
      interviewRuleTypes: [...catalog.interviewRuleTypes, "IP_RESTRICTION"] });
  });
  it("requires score aggregation when attempt limits are enabled", () => {
    render(<PolicyRuleCatalogEditor initial={catalog} onSave={vi.fn()} onReload={vi.fn()} />);
    fireEvent.click(screen.getByRole("switch", { name: "Score across attempts in QUIZ" }));
    expect(screen.getByRole("alert")).toHaveTextContent("requires Score across attempts");
    expect(screen.getByRole("button", { name: "Save rule catalog" })).toBeDisabled();
  });
  it("preserves edits on a rejected update and requires explicit reload", async () => {
    const reload = vi.fn();
    const save = vi.fn().mockRejectedValue(new Error("Catalog changed; reload"));
    render(<PolicyRuleCatalogEditor initial={catalog} onSave={save} onReload={reload} />);
    fireEvent.click(screen.getByRole("switch", { name: "IP restriction in INTERVIEW" }));
    fireEvent.click(screen.getByRole("button", { name: "Save rule catalog" }));
    await waitFor(() => expect(screen.getByRole("alert")).toBeInTheDocument());
    expect(screen.getByRole("switch", { name: "IP restriction in INTERVIEW" })).toBeChecked();
    expect(reload).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: "Reload catalog and discard changes" }));
    expect(reload).toHaveBeenCalledOnce();
  });
  it("keeps hidden saved rules read only and includes them in unrelated updates", () => {
    const change = vi.fn();
    const hidden = { type: "ATTEMPT_LIMIT", config: { maxAttempts: 1 } };
    render(<PolicyRulesEditor value={[hidden]} onChange={change}
      allowedRuleTypes={["CANDIDATE_AGREEMENT"]} targetType="INTERVIEW" />);
    expect(screen.queryByRole("switch", { name: "Attempt limit" })).not.toBeInTheDocument();
    expect(screen.getByText("Saved hidden rules (read only)")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("switch", { name: "Candidate agreement" }));
    expect(change).toHaveBeenCalledWith(expect.arrayContaining([hidden, { type: "CANDIDATE_AGREEMENT", config: { text: "" } }]));
    expect(hidden.config.maxAttempts).toBe(1);
    expect(screen.getByText(/Interview applies agreement, IP restriction and recording controls/)).toBeInTheDocument();
  });
  it("requires actual Admin role plus global permission, independently of role preview", () => {
    const access: CurrentAccessDTO = { roleCodes: ["TEACHER"], permissionCodes: [], globalPermissionCodes: [], roleAssignments: [], menuGroups: [] };
    expect(canManagePolicyRules(access, () => true)).toBe(false);
    access.roleCodes = ["ADMIN"];
    expect(canManagePolicyRules(access, () => false)).toBe(false);
    expect(canManagePolicyRules(access, () => true)).toBe(true);
  });
});
