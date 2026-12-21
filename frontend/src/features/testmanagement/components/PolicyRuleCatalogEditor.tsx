import { useState } from "react";
import { Button } from "@/shared/components/ui/button";
import { Switch } from "@/shared/components/ui/switch";
import { Label } from "@/shared/components/ui/label";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/shared/components/ui/table";
import type { PolicyRuleCatalog, PolicyRuleCatalogUpdate, PolicyRuleType } from "../types/exam-policy";
import { policyRuleLabels } from "../utils/exam-policy.utils";
import { getAssessmentErrorMessage } from "../utils/assessment.utils";

export function PolicyRuleCatalogEditor({ initial, onSave, onReload }: {
  initial: PolicyRuleCatalog;
  onSave: (request: PolicyRuleCatalogUpdate) => Promise<PolicyRuleCatalog>;
  onReload: () => void;
}) {
  const [current, setCurrent] = useState(initial);
  const [quiz, setQuiz] = useState(initial.quizRuleTypes);
  const [interview, setInterview] = useState(initial.interviewRuleTypes);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  const [saved, setSaved] = useState(false);
  const missingDependency = [quiz, interview].some((types) => types.includes("ATTEMPT_LIMIT") && !types.includes("SCORE_AGGREGATION"));
  const toggle = (values: PolicyRuleType[], type: PolicyRuleType, checked: boolean) => checked ? [...values, type] : values.filter((value) => value !== type);
  return <form className="flex flex-col gap-4" onSubmit={async (event) => {
    event.preventDefault(); if (pending || missingDependency) return;
    setPending(true); setError(""); setSaved(false);
    try {
      const result = await onSave({ expectedVersion: current.version, quizRuleTypes: quiz, interviewRuleTypes: interview });
      setCurrent(result); setQuiz(result.quizRuleTypes); setInterview(result.interviewRuleTypes); setSaved(true);
    } catch (failure) { setError(getAssessmentErrorMessage(failure, "Unable to save. The catalog may have changed; reload before retrying.")); }
    finally { setPending(false); }
  }}>
    <p className="text-sm text-muted-foreground">Applies to all departments. Selecting a rule controls availability in new configurations, not whether its behavior is implemented. Existing versions and assignments are retained.</p>
    <div className="overflow-x-auto rounded-md border"><Table className="table-fixed">
      <TableHeader><TableRow><TableHead className="w-2/5">Rule</TableHead><TableHead>Quiz</TableHead><TableHead>Interview</TableHead></TableRow></TableHeader>
      <TableBody>{(Object.keys(policyRuleLabels) as PolicyRuleType[]).map((type) => <TableRow key={type}>
        <TableCell className="whitespace-normal break-words">{policyRuleLabels[type]}</TableCell>
        {(["QUIZ", "INTERVIEW"] as const).map((target) => <TableCell key={target} className="whitespace-normal break-words">
          <div className="flex flex-col gap-2"><Switch id={target + "-" + type} aria-label={policyRuleLabels[type] + " in " + target}
            disabled={pending} checked={(target === "QUIZ" ? quiz : interview).includes(type)} onCheckedChange={(checked) => {
              setSaved(false);
              if (target === "QUIZ") setQuiz(toggle(quiz, type, checked)); else setInterview(toggle(interview, type, checked));
            }} /><Label className="text-xs text-muted-foreground" htmlFor={target + "-" + type}>
              {current.enforcementSupport[target].includes(type) ? `${target === "INTERVIEW" ? "Interview" : "Assessment"} runtime supported` : "Configuration only"}
            </Label></div>
        </TableCell>)}
      </TableRow>)}</TableBody>
    </Table></div>
    {missingDependency && <p role="alert" className="text-destructive">Attempt limit requires Score across attempts in the same policy type.</p>}
    {error && <div role="alert" className="flex flex-col gap-2"><p className="text-destructive">{error}</p><Button type="button" variant="outline" onClick={onReload}>Reload catalog and discard changes</Button></div>}
    {saved && <p role="status">Rule catalog saved.</p>}
    <div className="flex justify-end"><Button type="submit" disabled={pending || missingDependency}>{pending ? "Saving..." : "Save rule catalog"}</Button></div>
  </form>;
}
