import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useNavigate } from "react-router-dom";
import { Button } from "@/shared/components/ui/button";
import { Input } from "@/shared/components/ui/input";
import { Label } from "@/shared/components/ui/label";
import { Checkbox } from "@/shared/components/ui/checkbox";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/shared/components/ui/dialog";
import { examPolicyApi } from "../api/exam-policy.api";
import { usePolicyRuleCatalog } from "../hooks/usePolicyRuleCatalog";
import { availablePolicyRules, policyContexts } from "../utils/policy-context.utils";
import { isConfigurablePolicyRule, policyNameError, policyRuleLabels, validatePolicyRules } from "../utils/exam-policy.utils";
import { getAssessmentErrorMessage } from "../utils/assessment.utils";
import type { ExamPolicy, PolicyRuleType, PolicyTargetType } from "../types/exam-policy";

export function PolicyCrossCopy({ policy }: { policy: ExamPolicy }) {
  const navigate = useNavigate();
  const client = useQueryClient();
  const catalog = usePolicyRuleCatalog();
  const [open, setOpen] = useState(false);
  const [target, setTarget] = useState<PolicyTargetType>((policy.targetType ?? "QUIZ") === "QUIZ" ? "INTERVIEW" : "QUIZ");
  const [name, setName] = useState("");
  const [confirmed, setConfirmed] = useState(false);
  const [duplicate, setDuplicate] = useState(false);
  const allowed = catalog.data ? availablePolicyRules(catalog.data, target) : [];
  const sourceRules = policy.configuration?.rules ?? [];
  const removed = sourceRules.filter((rule) => !allowed.includes(rule.type as PolicyRuleType));
  const rules = sourceRules.filter(isConfigurablePolicyRule).filter((rule) => allowed.includes(rule.type));
  const invalid = validatePolicyRules(rules);
  const copy = useMutation({
    mutationFn: () => examPolicyApi.create({ targetType: target, departmentId: policy.departmentId,
      ownerScope: policy.ownerScope, name: name.trim(), description: policy.description ?? "",
      rules, allowDuplicate: duplicate }),
    onSuccess: (saved) => {
      setOpen(false);
      client.setQueryData(["exam-policies", "detail", saved.id], saved);
      void client.invalidateQueries({ queryKey: ["exam-policies", "list"] });
      navigate(policyContexts[saved.targetType ?? target].basePath + "/" + saved.id + "?view=summary");
    },
  });
  return <>
    <Button variant="outline" onClick={() => { setName(policy.name + " - copy"); setConfirmed(false); setDuplicate(false); copy.reset(); setOpen(true); }}>Copy policy</Button>
    <Dialog open={open} onOpenChange={(value) => { if (!copy.isPending) setOpen(value); }}>
      <DialogContent><DialogHeader><DialogTitle>Create a separate policy</DialogTitle>
        <DialogDescription>The source policy, versions and assignments stay unchanged.</DialogDescription></DialogHeader>
        <form className="flex flex-col gap-4" onSubmit={(event) => { event.preventDefault(); if (!invalid && !policyNameError(name) && catalog.isSuccess && (!removed.length || confirmed)) copy.mutate(); }}>
          <Label htmlFor="copy-target">Policy type</Label>
          <select id="copy-target" className="h-9 rounded-md border bg-background px-3" value={target}
            disabled={copy.isPending} onChange={(event) => { setTarget(event.target.value as PolicyTargetType); setConfirmed(false); }}>
            <option value="QUIZ">Assessment Policy</option><option value="INTERVIEW">Interview Policy</option>
          </select>
          <Label htmlFor="copy-name">New policy name</Label>
          <Input id="copy-name" maxLength={255} value={name} disabled={copy.isPending} onChange={(event) => setName(event.target.value)} />
          {!catalog.isSuccess && <div role="alert">Rule catalog unavailable.<Button type="button" variant="outline" onClick={() => catalog.refetch()}>Retry rule catalog</Button></div>}
          {removed.length > 0 && <div className="flex flex-col gap-3 rounded-md border p-3">
            <p>Rules unavailable in {policyContexts[target].title}:</p>
            <ul>{removed.map((rule) => <li key={rule.type}>{policyRuleLabels[rule.type as PolicyRuleType] ?? rule.type}</li>)}</ul>
            <div className="flex items-start gap-2"><Checkbox id="confirm-rule-removal" checked={confirmed} disabled={copy.isPending} onCheckedChange={(checked) => setConfirmed(checked === true)} />
              <Label htmlFor="confirm-rule-removal">Remove these rules from the new copy only</Label></div>
          </div>}
          <div className="flex items-start gap-2"><Checkbox id="copy-duplicate" checked={duplicate} disabled={copy.isPending} onCheckedChange={(checked) => setDuplicate(checked === true)} />
            <Label htmlFor="copy-duplicate">Allow a duplicate configuration</Label></div>
          {invalid && <p role="alert" className="text-destructive">{invalid} Create a new policy manually to choose different rules.</p>}
          {copy.isError && <p role="alert" className="text-destructive">{getAssessmentErrorMessage(copy.error, "Unable to copy policy.")}</p>}
          <div className="flex justify-end gap-2"><Button type="button" variant="outline" disabled={copy.isPending} onClick={() => setOpen(false)}>Cancel</Button>
            <Button disabled={copy.isPending || !catalog.isSuccess || !!policyNameError(name) || !!invalid || (removed.length > 0 && !confirmed)} type="submit">{copy.isPending ? "Creating..." : "Create copy"}</Button></div>
        </form>
      </DialogContent>
    </Dialog>
  </>;
}
