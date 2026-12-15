import { describe, expect, it, vi } from "vitest";
import axiosInstance from "@/shared/api/axios";
import type { PolicyCreateRequest } from "../types/exam-policy";
import { examPolicyApi } from "./exam-policy.api";

vi.mock("@/shared/api/axios", () => ({ default: { get: vi.fn(), post: vi.fn(), put: vi.fn() } }));

describe("access rules through the existing gateway contract", () => {
  it("submits normalized networks and unchanged agreement text for create, match, edit and assignment", async () => {
    const request: PolicyCreateRequest = { tenantId: 1, name: "Office policy", description: "", ownerScope: "ORGANIZATION",
      rules: [{ type: "IP_RESTRICTION", config: { allowedNetworks: [" 192.0.2.0/24 ", "", "192.0.2.0/24"] } },
        { type: "CANDIDATE_AGREEMENT", config: { text: "  I agree.\n<b>Plain text</b>  " } }] };
    const before = structuredClone(request);
    const normalized = [{ type: "IP_RESTRICTION", config: { allowedNetworks: ["192.0.2.0/24"] } }, request.rules[1]];
    vi.mocked(axiosInstance.post).mockResolvedValue({ data: {} });
    vi.mocked(axiosInstance.put).mockResolvedValue({ data: {} });
    await examPolicyApi.create(request);
    expect(axiosInstance.post).toHaveBeenLastCalledWith("/v1/exam-policies", { ...request, rules: normalized });
    await examPolicyApi.findMatches({ tenantId: 1, ownerScope: request.ownerScope, rules: request.rules });
    expect(axiosInstance.post).toHaveBeenLastCalledWith("/v1/exam-policies/matches", { tenantId: 1, ownerScope: "ORGANIZATION", rules: normalized });
    await examPolicyApi.updateRules("version-1", 4, request.rules);
    expect(axiosInstance.put).toHaveBeenLastCalledWith("/v1/exam-policy-versions/version-1", { expectedVersion: 4, rules: normalized });
    await examPolicyApi.createAndAssign("assessment-1", request);
    expect(axiosInstance.post).toHaveBeenLastCalledWith("/v1/assessment/assessment-1/policy/configuration", { ...request, rules: normalized });
    vi.mocked(axiosInstance.get).mockResolvedValueOnce({ data: { configuration: { rules: normalized } } });
    expect((await examPolicyApi.getById("policy-1")).configuration?.rules).toEqual(normalized);
    expect(request).toEqual(before);
  });
});
