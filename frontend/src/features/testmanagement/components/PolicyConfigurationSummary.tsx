import { Badge } from "@/shared/components/ui/badge";
import { useQuery } from "@tanstack/react-query";
import { examPolicyApi } from "../api/exam-policy.api";
import type { PolicyRule } from "../types/exam-policy";
import type { PolicyVersion } from "../types/exam-policy";
import { describePolicyRule, policyRuleLabels } from "../utils/exam-policy.utils";

export function PolicyStateBadge({ state }: { state: PolicyVersion["state"] }) {
  return <Badge variant="outline" className={state === "SEALED"
    ? "border-emerald-200 bg-emerald-50 font-semibold text-emerald-700 dark:border-emerald-800 dark:bg-emerald-950 dark:text-emerald-300"
    : "border-amber-200 bg-amber-50 text-amber-800 dark:border-amber-800 dark:bg-amber-950 dark:text-amber-300"}>{state}</Badge>;
}

function RuleDescription({ rule }: { rule: PolicyRule }) {
  const id = rule.type === "SCORING" && typeof rule.config?.rubricId === "string" ? rule.config.rubricId : "";
  const number = Number(rule.config?.versionNumber);
  const rubric = useQuery({ queryKey: ["policy-rubric-version", id, number],
    queryFn: () => examPolicyApi.getRubricVersion(id, number), enabled: !!id && Number.isInteger(number) && number > 0 });
  return <span className="text-muted-foreground">{describePolicyRule(rule, rubric.data?.title)}</span>;
}

export function PolicyConfigurationSummary({ version, showVersion = true }: { version: PolicyVersion; showVersion?: boolean }) {
  return <div className="space-y-3 text-sm">{showVersion && <div className="flex gap-2"><Badge variant="secondary">Revision {version.revisionNumber}</Badge><PolicyStateBadge state={version.state} /></div>}
    {version.rules.length ? <ul className="divide-y rounded-lg border px-4">{version.rules.map((rule) => <li key={rule.type} className="flex flex-wrap justify-between gap-2 py-3"><span>{policyRuleLabels[rule.type] ?? rule.type}</span><RuleDescription rule={rule} /></li>)}</ul> : <p className="text-muted-foreground">This configuration has no rules.</p>}
  </div>;
}
