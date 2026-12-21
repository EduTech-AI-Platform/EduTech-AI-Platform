import { describe, expect, it, vi } from "vitest";
import axiosInstance from "@/shared/api/axios";
import type { PolicyCreateRequest } from "../types/exam-policy";
import { examPolicyApi } from "./exam-policy.api";

vi.mock("@/shared/api/axios", () => ({ default: { get: vi.fn(), post: vi.fn(), put: vi.fn() } }));

describe("access rules through the existing gateway contract", () => {
  it("uses the gateway catalog endpoints and explicit policy list target", async () => {
    const catalog = { version: 2, quizRuleTypes: [], interviewRuleTypes: [], enforcementSupport: { QUIZ: [], INTERVIEW: [] } };
    vi.mocked(axiosInstance.get).mockResolvedValueOnce({ data: catalog });
    expect(await examPolicyApi.getRuleCatalog()).toEqual(catalog);
    expect(axiosInstance.get).toHaveBeenLastCalledWith("/v1/policy-rule-catalog");
    const request = { expectedVersion: 2, quizRuleTypes: [], interviewRuleTypes: [] };
    vi.mocked(axiosInstance.put).mockResolvedValueOnce({ data: { ...catalog, version: 3 } });
    expect((await examPolicyApi.updateRuleCatalog(request)).version).toBe(3);
    expect(axiosInstance.put).toHaveBeenLastCalledWith("/v1/policy-rule-catalog", request);
    vi.mocked(axiosInstance.get).mockResolvedValueOnce({ data: { content: [] } });
    await examPolicyApi.getAll({ page: 0, size: 10, targetType: "INTERVIEW" });
    expect(axiosInstance.get).toHaveBeenLastCalledWith("/v1/exam-policies", { params: { page: 0, size: 10, targetType: "INTERVIEW" } });
  });
  it("submits normalized networks and unchanged agreement text for create, match, edit and assignment", async () => {
    const request: PolicyCreateRequest = { targetType: "QUIZ", departmentId: 1, name: "Office policy", description: "", ownerScope: "ORGANIZATION",
      rules: [{ type: "IP_RESTRICTION", config: { allowedNetworks: [" 192.0.2.0/24 ", "", "192.0.2.0/24"] } },
        { type: "CANDIDATE_AGREEMENT", config: { text: "  I agree.\n<b>Plain text</b>  " } }] };
    const before = structuredClone(request);
    const normalized = [{ type: "IP_RESTRICTION", config: { allowedNetworks: ["192.0.2.0/24"] } }, request.rules[1]];
    vi.mocked(axiosInstance.post).mockResolvedValue({ data: {} });
    vi.mocked(axiosInstance.put).mockResolvedValue({ data: {} });
    await examPolicyApi.create(request);
    expect(axiosInstance.post).toHaveBeenLastCalledWith("/v1/exam-policies", { ...request, rules: normalized });
    await examPolicyApi.findMatches({ departmentId: 1, ownerScope: request.ownerScope, rules: request.rules });
    expect(axiosInstance.post).toHaveBeenLastCalledWith("/v1/exam-policies/matches", { departmentId: 1, ownerScope: "ORGANIZATION", rules: normalized });
    await examPolicyApi.updateRules("version-1", 4, request.rules);
    expect(axiosInstance.put).toHaveBeenLastCalledWith("/v1/exam-policy-versions/version-1", { expectedVersion: 4, rules: normalized });
    await examPolicyApi.createAndAssign("assessment-1", request);
    expect(axiosInstance.post).toHaveBeenLastCalledWith("/v1/assessment/assessment-1/policy/configuration", { ...request, rules: normalized });
    vi.mocked(axiosInstance.get).mockResolvedValueOnce({ data: { configuration: { rules: normalized } } });
    expect((await examPolicyApi.getById("policy-1")).configuration?.rules).toEqual(normalized);
    expect(request).toEqual(before);
  });
});
