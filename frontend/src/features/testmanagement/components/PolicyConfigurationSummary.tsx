import { Badge } from "@/shared/components/ui/badge";
import type { PolicyRule } from "../types/exam-policy";
import type { PolicyVersion } from "../types/exam-policy";
import { describePolicyRule, policyRuleLabels } from "../utils/exam-policy.utils";

export function PolicyStateBadge({ state }: { state: PolicyVersion["state"] }) {
  return <Badge variant="outline" className={state === "SEALED"
    ? "border-emerald-200 bg-emerald-50 font-semibold text-emerald-700 dark:border-emerald-800 dark:bg-emerald-950 dark:text-emerald-300"
    : "border-amber-200 bg-amber-50 text-amber-800 dark:border-amber-800 dark:bg-amber-950 dark:text-amber-300"}>{state}</Badge>;
}

function RuleDescription({ rule }: { rule: PolicyRule }) {
  return <span className="min-w-0 whitespace-pre-wrap text-muted-foreground [overflow-wrap:anywhere]">{describePolicyRule(rule)}</span>;
}

export function PolicyConfigurationSummary({ version, showVersion = true }: { version: PolicyVersion; showVersion?: boolean }) {
  return <div className="space-y-3 text-sm">{showVersion && <div className="flex gap-2"><Badge variant="secondary">Revision {version.revisionNumber}</Badge><PolicyStateBadge state={version.state} /></div>}
    {version.rules.length ? <ul className="divide-y rounded-lg border px-4">{version.rules.map((rule, index) => <li key={`${rule.type}-${index}`} className="flex flex-wrap justify-between gap-2 py-3"><span>{policyRuleLabels[rule.type as keyof typeof policyRuleLabels] ?? rule.type}</span><RuleDescription rule={rule} /></li>)}</ul> : <p className="text-muted-foreground">This configuration has no rules.</p>}
  </div>;
}
