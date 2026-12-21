import { describe, expect, it, vi } from "vitest";
import axiosInstance from "@/shared/api/axios";
import type { ExamPolicy, PolicyCreateRequest } from "../types/exam-policy";
import { examPolicyApi } from "./exam-policy.api";

vi.mock("@/shared/api/axios", () => ({ default: { get: vi.fn(), post: vi.fn(), put: vi.fn() } }));

describe("recording settings in the existing gateway API contract", () => {
  it("preserves booleans and days in create, match, update and retrieval payloads", async () => {
    const request: PolicyCreateRequest = { targetType: "INTERVIEW", departmentId: 1, name: "Interview", description: "", ownerScope: "ORGANIZATION",
      rules: [{ type: "INTERVIEW_RECORDING", config: { saveVideoRecording: true, saveAudioRecording: false, compressAfterDays: 7 } }] };
    const saved: ExamPolicy = { targetType: "INTERVIEW", id: "policy-1", departmentId: 1, name: request.name, ownerScope: request.ownerScope,
      status: "ACTIVE", isActive: true, version: 0,
      configuration: { id: "version-1", policyId: "policy-1", revisionNumber: 1, version: 0, state: "DRAFT", rules: request.rules } };
    vi.mocked(axiosInstance.post).mockResolvedValue({ data: saved });
    vi.mocked(axiosInstance.put).mockResolvedValue({ data: saved });
    vi.mocked(axiosInstance.get).mockResolvedValue({ data: saved });
    expect(await examPolicyApi.create(request)).toEqual(saved);
    expect(axiosInstance.post).toHaveBeenCalledWith("/v1/exam-policies", request);
    const match = { departmentId: 1, ownerScope: request.ownerScope, rules: request.rules };
    vi.mocked(axiosInstance.post).mockResolvedValueOnce({ data: [saved] });
    expect(await examPolicyApi.findMatches(match)).toEqual([saved]);
    expect(axiosInstance.post).toHaveBeenLastCalledWith("/v1/exam-policies/matches", match);
    expect(await examPolicyApi.updateRules("version-1", 0, request.rules)).toEqual(saved);
    expect(axiosInstance.put).toHaveBeenCalledWith("/v1/exam-policy-versions/version-1", { expectedVersion: 0, rules: request.rules });
    expect((await examPolicyApi.getById("policy-1")).configuration?.rules).toEqual(request.rules);
    expect(axiosInstance.get).toHaveBeenCalledWith("/v1/exam-policies/policy-1");
  });
});
