import { useState, type FormEvent } from "react";
import { useMutation } from "@tanstack/react-query";
import { Button } from "@/shared/components/ui/button";
import { examPolicyApi } from "../api/exam-policy.api";
import type { AssessmentPolicyLink, ExamPolicy, PolicyCreateRequest, PolicyRule } from "../types/exam-policy";
import { validatePolicyRules } from "../utils/exam-policy.utils";
import { getAssessmentErrorMessage } from "../utils/assessment.utils";
import { PolicyRulesEditor } from "./PolicyRulesEditor";
import { PolicyMatchDialog } from "./PolicyMatchDialog";
import { PolicyCreationDialog } from "./PolicyCreationDialog";
import { usePolicyUnsavedChanges } from "../hooks/usePolicyUnsavedChanges";

export function AssessmentPolicyConfigurationEditor({ assessmentId, tenantId, source, onSaved, onCancel }: {
  assessmentId: string; tenantId: number; source?: ExamPolicy;
  onSaved: (link: AssessmentPolicyLink, policyName: string, created: boolean) => void; onCancel: () => void;
}) {
  const [rules, setRules] = useState<PolicyRule[]>(source?.configuration?.rules.filter((rule) => rule.type !== "MONITOR_TAB_SWITCH") ?? []);
  const [matches, setMatches] = useState<ExamPolicy[]>([]);
  const [submitted, setSubmitted] = useState<PolicyCreateRequest | null>(null);
  const [error, setError] = useState("");
  const [creation, setCreation] = useState<PolicyCreateRequest | null>(null);
  const [creationError, setCreationError] = useState("");
  const dirty = JSON.stringify(rules) !== JSON.stringify(source?.configuration?.rules.filter((rule) => rule.type !== "MONITOR_TAB_SWITCH") ?? []);
  usePolicyUnsavedChanges(dirty);
  const save = useMutation({
    mutationFn: (choice: { request: PolicyCreateRequest } | { reuse: ExamPolicy }) => "reuse" in choice
      ? examPolicyApi.assign(assessmentId, choice.reuse.configuration!)
      : examPolicyApi.createAndAssign(assessmentId, choice.request),
    onSuccess: (result, choice) => onSaved(result, "reuse" in choice ? choice.reuse.name : choice.request.name, "request" in choice),
    onError: (failure) => {
      const message = getAssessmentErrorMessage(failure, "Unable to save and assign the policy. Your unsaved configuration is preserved.");
      if (creation) setCreationError(message);
      else { setMatches([]); setError(message); }
    },
  });
  const check = useMutation({
    mutationFn: async ({ request, stage }: { request: PolicyCreateRequest; stage: "rules" | "identity" }) => ({ request, stage,
      found: await examPolicyApi.findMatches({ tenantId, ownerScope: request.ownerScope, rules: request.rules }) }),
    onSuccess: ({ request, found, stage }) => {
      setSubmitted(request);
      if (found.length && !request.allowDuplicate) { setCreation(null); setMatches(found); }
      else if (stage === "rules") { setCreationError(""); setCreation(request); }
      else save.mutate({ request });
    },
    onError: (failure) => {
      const message = getAssessmentErrorMessage(failure, "Unable to check for matching configurations.");
      if (creation) setCreationError(message); else setError(message);
    },
  });
  const busy = save.isPending || check.isPending;
  const submit = (event: FormEvent) => {
    event.preventDefault();
    const invalid = validatePolicyRules(rules);
    if (invalid) { setError(invalid); return; }
    setError("");
    check.mutate({ stage: "rules", request: { tenantId, name: "", description: source?.description ?? "", ownerScope: source?.ownerScope ?? "ORGANIZATION", rules } });
  };
  return <form onSubmit={submit} noValidate className="space-y-4 text-sm">
    <p className="text-sm text-muted-foreground">{source ? `Edit the configuration based on “${source.name}”. The original policy stays unchanged.` : "Choose the assessment configuration."} Matching policies are checked first. Enter new details only when creating a separate policy.</p>
    {source?.configuration?.rules.some((rule) => rule.type === "MONITOR_TAB_SWITCH") && <p className="text-sm text-muted-foreground">The legacy tab-monitoring rule is excluded from new configurations.</p>}
    {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
    <fieldset disabled={busy} className="space-y-4">
      <PolicyRulesEditor value={rules} onChange={setRules} tenantId={tenantId} disabled={busy} />
    </fieldset>
    <div className="flex justify-end gap-2"><Button type="button" variant="outline" disabled={busy} onClick={onCancel}>Cancel configuration changes</Button><Button disabled={busy || !!validatePolicyRules(rules)} type="submit">{busy ? "Checking..." : "Save and assign policy"}</Button></div>
    <PolicyMatchDialog matches={matches} pending={busy} onCancel={() => setMatches([])} onReuse={(reuse) => save.mutate({ reuse })}
      onCreate={() => {
        if (!submitted) return;
        setMatches([]); setCreationError(""); setCreation({ ...submitted, allowDuplicate: true });
      }} />
    {creation && <PolicyCreationDialog request={creation} pending={busy} error={creationError} assign
      onCancel={() => { setCreation(null); setCreationError(""); }}
      onSubmit={(request) => {
        setCreationError("");
        check.mutate({ stage: "identity", request: { ...request, allowDuplicate: creation.allowDuplicate && request.ownerScope === creation.ownerScope } });
      }} />}
  </form>;
}
