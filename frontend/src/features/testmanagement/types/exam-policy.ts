import type { PageResponse } from "@/shared/types/common/pageable";

// MONITOR_TAB_SWITCH is retained only to read historical API responses.
export type PolicyRuleType = "ATTEMPT_LIMIT" | "RANDOMIZE_QUESTIONS" | "RANDOMIZE_OPTIONS" | "SCORING"
  | "LATE_ENTRY" | "REQUIRE_FULLSCREEN" | "MONITOR_TAB_SWITCH" | "HANDLE_VIOLATION"
  | "SCORE_VISIBILITY" | "ANSWER_VISIBILITY";
export type PolicyScope = "PERSONAL" | "ORGANIZATION";
export interface PolicyRule {
  type: PolicyRuleType;
  config: Record<string, string | number | null> | null;
}
export interface PolicyVersion {
  id: string;
  policyId: string;
  revisionNumber: number;
  state: "DRAFT" | "SEALED";
  version: number;
  rules: PolicyRule[];
}
export interface ExamPolicy {
  id: string;
  tenantId: number;
  name: string;
  description?: string | null;
  ownerScope: PolicyScope;
  status: "ACTIVE" | "ARCHIVED";
  isActive: boolean;
  version: number;
  updatedAt?: string;
  configuration?: PolicyVersion | null;
}
export interface PolicyCreateRequest {
  tenantId: number;
  name: string;
  description: string;
  ownerScope: PolicyScope;
  rules: PolicyRule[];
  allowDuplicate?: boolean;
}
export interface PolicyMatchRequest {
  tenantId: number;
  ownerScope: PolicyScope;
  rules: PolicyRule[];
  excludedPolicyId?: string;
}
export type PolicyPage = Pick<PageResponse<ExamPolicy>, "content" | "size" | "totalElements" | "totalPages">;
export interface PolicyRubricOption {
  id: string;
  title: string;
  tenantId: number;
  isActive: boolean;
  deletedAt?: string | null;
}
export interface PolicyRubricVersion {
  id: string;
  rubricId: string;
  versionNumber: number;
  title: string;
  tenantId: number;
  criteria: { name: string; maxScore: number }[];
}
export type PolicyRubricPage<T> = Pick<PageResponse<T>, "content" | "totalPages">;
export interface AssessmentPolicyLink {
  policyStatus?: "ACTIVE" | "ARCHIVED" | null;
  policyMetadataVersion?: number | null;
  assessmentId: string;
  assessmentStatus: string;
  assessmentVersionNumber: number;
  policyVersion: PolicyVersion | null;
}
