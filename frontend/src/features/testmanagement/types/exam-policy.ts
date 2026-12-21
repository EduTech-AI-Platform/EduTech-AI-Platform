import type { PageResponse } from "@/shared/types/common/pageable";

export type PolicyRuleType =
  | "ATTEMPT_LIMIT"
  | "RANDOMIZE_QUESTIONS"
  | "RANDOMIZE_OPTIONS"
  | "LATE_ENTRY"
  | "REQUIRE_FULLSCREEN"
  | "SCORE_VISIBILITY"
  | "ANSWER_VISIBILITY"
  | "ENTRY_VERIFICATION"
  | "SCORE_AGGREGATION"
  | "INTERVIEW_RECORDING"
  | "IP_RESTRICTION"
  | "CANDIDATE_AGREEMENT";
export type PolicyTargetType = "QUIZ" | "INTERVIEW";
export interface PolicyRuleCatalog {
  version: number;
  quizRuleTypes: PolicyRuleType[];
  interviewRuleTypes: PolicyRuleType[];
  enforcementSupport: Record<PolicyTargetType, PolicyRuleType[]>;
}
export interface PolicyRuleCatalogUpdate {
  expectedVersion: number;
  quizRuleTypes: PolicyRuleType[];
  interviewRuleTypes: PolicyRuleType[];
}
export type PolicyScope = "PERSONAL" | "ORGANIZATION";
export interface PolicyRule {
  type: string;
  config: Record<string, string | string[] | number | boolean | InterviewResultPolicy | null> | null;
}
export type ConfigurablePolicyRule = Omit<PolicyRule, "type"> & {
  type: PolicyRuleType;
};
export interface PolicyVersion {
  id: string;
  policyId: string;
  revisionNumber: number;
  state: "DRAFT" | "SEALED";
  version: number;
  rules: PolicyRule[];
}
export interface ExamPolicy {
  targetType: PolicyTargetType;
  id: string;
  departmentId: number;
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
  targetType?: PolicyTargetType;
  departmentId: number;
  name: string;
  description: string;
  ownerScope: PolicyScope;
  rules: ConfigurablePolicyRule[];
  allowDuplicate?: boolean;
}
export interface PolicyMatchRequest {
  targetType?: PolicyTargetType;
  departmentId: number;
  ownerScope: PolicyScope;
  rules: ConfigurablePolicyRule[];
  excludedPolicyId?: string;
}
export type PolicyPage = Pick<
  PageResponse<ExamPolicy>,
  "content" | "size" | "totalElements" | "totalPages"
>;
export interface PolicyRubricOption {
  id: string;
  title: string;
  departmentId: number;
  isActive: boolean;
  deletedAt?: string | null;
}
export interface PolicyRubricVersion {
  id: string;
  rubricId: string;
  versionNumber: number;
  title: string;
  departmentId: number;
  criteria: { name: string; maxScore: number }[];
}
export type PolicyRubricPage<T> = Pick<
  PageResponse<T>,
  "content" | "totalPages"
>;
export interface AssessmentPolicyLink {
  policyStatus?: "ACTIVE" | "ARCHIVED" | null;
  policyMetadataVersion?: number | null;
  assessmentId: string;
  assessmentStatus: string;
  assessmentVersionNumber: number;
  policyVersion: PolicyVersion | null;
}

export interface InterviewResultPolicy {
  approval: "MANUAL" | "AUTO";
  delivery: "DISABLED" | "MANUAL" | "AFTER_APPROVAL";
  linkDays: number;
  replayDays: number;
  retentionDays: number;
  download: boolean;
  visible: string[];
}
