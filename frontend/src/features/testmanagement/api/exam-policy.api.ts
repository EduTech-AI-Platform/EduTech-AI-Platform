import { normalizeAccessPolicyRules } from "../utils/policy-access.utils";
import axiosInstance from "@/shared/api/axios";
import type { AssessmentPolicyLink, PolicyTargetType, PolicyRuleCatalog, PolicyRuleCatalogUpdate, ExamPolicy, PolicyCreateRequest, PolicyMatchRequest, PolicyPage, PolicyRule, PolicyScope, PolicyVersion, PolicyRubricOption, PolicyRubricVersion, PolicyRubricPage } from "../types/exam-policy";

const path = "/v1/exam-policies";
export const examPolicyApi = {
  async getRuleCatalog() {
    return (await axiosInstance.get<PolicyRuleCatalog>("/v1/policy-rule-catalog")).data;
  },
  async updateRuleCatalog(request: PolicyRuleCatalogUpdate) {
    return (await axiosInstance.put<PolicyRuleCatalog>("/v1/policy-rule-catalog", request)).data;
  },
  async getAll(params: { page: number; size: number; search?: string; ownerScope?: PolicyScope; departmentId?: number; sort?: string; targetType?: PolicyTargetType }) {
    return (await axiosInstance.get<PolicyPage>(path, { params })).data;
  },
  async getById(id: string) {
    return (await axiosInstance.get<ExamPolicy>(`${path}/${id}`)).data;
  },
  async getArchived(params: { page: number; size: number; search?: string; ownerScope?: PolicyScope; sort?: string; targetType?: PolicyTargetType }) {
    return (await axiosInstance.get<PolicyPage>(`${path}/archived`, { params })).data;
  },
  async create(request: PolicyCreateRequest) {
    return (await axiosInstance.post<ExamPolicy>(path, { ...request, rules: normalizeAccessPolicyRules(request.rules) })).data;
  },
  async findMatches(request: PolicyMatchRequest) {
    return (await axiosInstance.post<ExamPolicy[]>(`${path}/matches`, { ...request, rules: normalizeAccessPolicyRules(request.rules) })).data;
  },
  async update(id: string, request: { name: string; description: string; expectedVersion: number }) {
    return (await axiosInstance.put<ExamPolicy>(`${path}/${id}`, request)).data;
  },
  async updateRules(id: string, expectedVersion: number, rules: PolicyRule[], details?: { name?: string; description?: string; ownerScope?: PolicyScope; allowDuplicate?: boolean }) {
    return (await axiosInstance.put<ExamPolicy>(`/v1/exam-policy-versions/${id}`, { expectedVersion, rules: normalizeAccessPolicyRules(rules), ...details })).data;
  },
  async changeStatus(id: string, action: "archive" | "restore", expectedVersion: number) {
    return (await axiosInstance.post<ExamPolicy>(`${path}/${id}/${action}`, { expectedVersion })).data;
  },
  async getRubrics(departmentId: number, page: number) {
    return (await axiosInstance.get<PolicyRubricPage<PolicyRubricOption>>("/v1/rubric", { params: { departmentId, page, size: 10, isActive: true } })).data;
  },
  async getRubricVersions(id: string, page: number) {
    return (await axiosInstance.get<PolicyRubricPage<PolicyRubricVersion>>(`/v1/rubric/${id}/versions`, { params: { page, size: 10, sort: "versionNumber,desc" } })).data;
  },
  async getRubricVersion(id: string, versionNumber: number) {
    return (await axiosInstance.get<PolicyRubricVersion>(`/v1/rubric/${id}/versions/${versionNumber}`)).data;
  },
  async getAssessmentPolicy(id: string) {
    return (await axiosInstance.get<AssessmentPolicyLink>(`/v1/assessment/${id}/policy`)).data;
  },
  async archiveAssessmentPolicy(id: string, expectedVersion: number) {
    return (await axiosInstance.post<AssessmentPolicyLink>(`/v1/assessment/${id}/policy/archive`, { expectedVersion })).data;
  },
  async createAndAssign(id: string, request: PolicyCreateRequest) {
    return (await axiosInstance.post<AssessmentPolicyLink>(`/v1/assessment/${id}/policy/configuration`, { ...request, rules: normalizeAccessPolicyRules(request.rules) })).data;
  },
  async assign(id: string, version: PolicyVersion) {
    return (await axiosInstance.put<AssessmentPolicyLink>(`/v1/assessment/${id}/policy`, {
      policyVersionId: version.id, expectedVersion: version.version,
    })).data;
  },
  async remove(id: string) {
    return (await axiosInstance.delete<AssessmentPolicyLink>(`/v1/assessment/${id}/policy`)).data;
  },
};
