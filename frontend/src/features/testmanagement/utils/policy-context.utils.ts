import type { CurrentAccessDTO } from "@/shared/auth/types/access";
import type { PolicyRuleCatalog, PolicyRuleType, PolicyTargetType } from "../types/exam-policy";

export const policyContexts = {
  QUIZ: { basePath: "/quiz-policies", title: "Assessment Policies" },
  INTERVIEW: { basePath: "/interview-policies", title: "Interview Policies" },
};
export function availablePolicyRules(catalog: PolicyRuleCatalog, target: PolicyTargetType): PolicyRuleType[] {
  return target === "QUIZ" ? catalog.quizRuleTypes : catalog.interviewRuleTypes;
}
export function canManagePolicyRules(access: CurrentAccessDTO | undefined, hasGlobalPermission: (permission: string) => boolean = () => false): boolean {
  return !!access && (access.roleCodes?.some((role) => role.toUpperCase().replace(/^ROLE_/, "") === "ADMIN")
    || access.roleAssignments?.some((role) => role.roleCode.toUpperCase().replace(/^ROLE_/, "") === "ADMIN"))
    && hasGlobalPermission("ASSESSMENT_UPDATE");
}
