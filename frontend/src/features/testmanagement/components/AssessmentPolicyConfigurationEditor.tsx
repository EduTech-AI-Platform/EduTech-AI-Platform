import { usePolicyRuleCatalog } from "../hooks/usePolicyRuleCatalog";
import { availablePolicyRules } from "../utils/policy-context.utils";
import { useState, type FormEvent } from "react";
import { useMutation } from "@tanstack/react-query";
import { Button } from "@/shared/components/ui/button";
import { examPolicyApi } from "../api/exam-policy.api";
import type { AssessmentPolicyLink, ExamPolicy, PolicyCreateRequest, PolicyRule } from "../types/exam-policy";
import { configurablePolicyRules, policyRuleLabels, validatePolicyRules } from "../utils/exam-policy.utils";
import { getAssessmentErrorMessage } from "../utils/assessment.utils";
import { PolicyRulesEditor } from "./PolicyRulesEditor";
import { PolicyMatchDialog } from "./PolicyMatchDialog";
import { PolicyCreationDialog } from "./PolicyCreationDialog";
import { usePolicyUnsavedChanges } from "../hooks/usePolicyUnsavedChanges";

export function AssessmentPolicyConfigurationEditor({ assessmentId, departmentId, source, onSaved, onCancel, fixedQuestions = false }: {
  assessmentId: string; departmentId: number; source?: ExamPolicy; fixedQuestions?: boolean;
  onSaved: (link: AssessmentPolicyLink, policyName: string, created: boolean) => void; onCancel: () => void;
}) {
  const catalog = usePolicyRuleCatalog();
  const availableTypes = catalog.data ? availablePolicyRules(catalog.data, "QUIZ") : [];
  const [rules, setRules] = useState<PolicyRule[]>(source?.configuration?.rules ?? []);
  const effectiveRules = fixedQuestions && availableTypes.includes("RANDOMIZE_QUESTIONS")
    ? rules.filter((rule) => rule.type !== "RANDOMIZE_QUESTIONS") : rules;
  const unavailableRules = catalog.data ? configurablePolicyRules(effectiveRules).filter((rule) => !availableTypes.includes(rule.type)) : [];
  const [matches, setMatches] = useState<ExamPolicy[]>([]);
  const [submitted, setSubmitted] = useState<PolicyCreateRequest | null>(null);
  const [error, setError] = useState("");
  const [creation, setCreation] = useState<PolicyCreateRequest | null>(null);
  const [creationError, setCreationError] = useState("");
  const dirty = JSON.stringify(rules) !== JSON.stringify(source?.configuration?.rules ?? []);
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
      found: await examPolicyApi.findMatches({ targetType: "QUIZ", departmentId, ownerScope: request.ownerScope, rules: configurablePolicyRules(request.rules) }) }),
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
    if (!catalog.isSuccess) return;
    const invalid = validatePolicyRules(effectiveRules);
    if (invalid) { setError(invalid); return; }
    setError("");
    check.mutate({ stage: "rules", request: { targetType: "QUIZ", departmentId, name: "", description: source?.description ?? "", ownerScope: source?.ownerScope ?? "ORGANIZATION", rules: configurablePolicyRules(effectiveRules) } });
  };
  return <form onSubmit={submit} noValidate className="space-y-4 text-sm">
    <p className="text-sm text-muted-foreground">{source ? `Edit the configuration based on “${source.name}”. The original policy stays unchanged.` : "Choose the assessment configuration."} Matching policies are checked first. Enter new details only when creating a separate policy.</p>
    {!catalog.isSuccess && <p role="alert">{catalog.isError ? "Unable to load rule catalog." : "Loading rule catalog..."}<Button type="button" variant="outline" onClick={() => catalog.refetch()}>Retry rule catalog</Button></p>}
    {unavailableRules.length > 0 && <div role="note" className="flex flex-col gap-2 rounded-md border p-3">
      <p>Saved unavailable rules are retained when reusing an existing policy. Creating a separate policy requires explicitly removing them from the new configuration.</p>
      <p>{unavailableRules.map((rule) => policyRuleLabels[rule.type]).join(", ")}</p>
      <Button type="button" variant="outline" disabled={busy} onClick={() => setRules(effectiveRules.filter((rule) => availableTypes.includes(rule.type as typeof availableTypes[number])))}>Remove unavailable rules from the new configuration</Button>
    </div>}
    {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
    <fieldset disabled={busy || !catalog.isSuccess} className="space-y-4">
      <PolicyRulesEditor allowedRuleTypes={availableTypes} targetType="QUIZ" value={effectiveRules} onChange={setRules} disabled={busy || !catalog.isSuccess} fixedQuestions={fixedQuestions} />
    </fieldset>
    <div className="flex justify-end gap-2"><Button type="button" variant="outline" disabled={busy || !catalog.isSuccess} onClick={onCancel}>Cancel configuration changes</Button><Button disabled={busy || !catalog.isSuccess || !!validatePolicyRules(effectiveRules)} type="submit">{busy ? "Checking..." : "Save and assign policy"}</Button></div>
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
