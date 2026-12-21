import type { PolicyRule, PolicyRuleType, PolicyTargetType } from "../types/exam-policy";
import { allowsSeveralAttempts, describePolicyRule, newPolicyRule, policyRuleErrors, policyRuleLabels, scoreAggregationModes, withoutUnusedAggregation } from "../utils/exam-policy.utils";
import { NumericInput } from "./NumericInput";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/shared/components/ui/card";
import { Switch } from "@/shared/components/ui/switch";
import { Label } from "@/shared/components/ui/label";
import { PolicyAccessFields } from "./PolicyAccessFields";
import { PolicyRecordingFields } from "./PolicyRecordingFields";

const selectClass = "h-9 w-full rounded-md border border-input bg-background px-3 text-sm";
export function PolicyRulesEditor({ value, onChange, disabled = false, fixedQuestions = false, allowedRuleTypes, targetType = "QUIZ" }: {
  value: PolicyRule[]; onChange: (rules: PolicyRule[]) => void; disabled?: boolean; fixedQuestions?: boolean; allowedRuleTypes?: PolicyRuleType[]; targetType?: PolicyTargetType;
}) {
  const hiddenRules = allowedRuleTypes ? value.filter((rule) =>
    Object.prototype.hasOwnProperty.call(policyRuleLabels, rule.type) && !allowedRuleTypes.includes(rule.type as PolicyRuleType)) : [];
  const commit = (rules: PolicyRule[]) => {
    const updated = withoutUnusedAggregation(rules);
    onChange([...updated.filter((rule) => !hiddenRules.some((hidden) => hidden.type === rule.type)), ...hiddenRules]);
  };
  const replace = (type: PolicyRuleType, config: PolicyRule["config"]) =>
    commit(value.map((rule) => rule.type === type ? { type, config } : rule));
  const setEnabled = (type: PolicyRuleType, enabled: boolean) => {
    const otherRules = value.filter((rule) => rule.type !== type);
    commit(enabled ? [...otherRules, newPolicyRule(type)] : otherRules);
  };
  const chooseAggregation = (mode: string) =>
    onChange([...value.filter((rule) => rule.type !== "SCORE_AGGREGATION"), { type: "SCORE_AGGREGATION", config: { mode } }]);
  const historicalRules = value.filter((rule) => !Object.prototype.hasOwnProperty.call(policyRuleLabels, rule.type));
  return <Card>
    <CardHeader><CardTitle className="text-base font-semibold">Rule configuration</CardTitle><CardDescription>{targetType === "INTERVIEW" ? "Choose the settings available for Interview Policies." : "Select the rules to apply. Leave Attempt limit off to allow unlimited attempts."}</CardDescription></CardHeader>
    {targetType === "INTERVIEW" && <p role="note" className="px-6 text-sm text-muted-foreground">Interview applies agreement, IP restriction and recording controls, including scheduled storage compression. Other settings may be configuration only.</p>}
    <CardContent className="grid gap-4 md:grid-cols-2">
      {hiddenRules.length > 0 && <section className="flex flex-col gap-2 rounded-lg border border-dashed p-4 text-sm md:col-span-2">
        <p className="font-medium">Saved hidden rules (read only)</p>
        <p className="text-muted-foreground">These settings remain in the saved configuration. An administrator has hidden their controls for this policy type.</p>
        <ul className="flex flex-col gap-2">{hiddenRules.map((rule) => <li key={rule.type} className="whitespace-pre-wrap [overflow-wrap:anywhere]">{policyRuleLabels[rule.type as PolicyRuleType]}: {describePolicyRule(rule)}</li>)}</ul>
      </section>}
      {historicalRules.length > 0 && <div className="space-y-2 rounded-lg border border-dashed p-4 text-sm md:col-span-2">
        <p className="font-medium">Historical rules (read only)</p>
        <p className="text-muted-foreground">These rules are kept in the saved configuration for history. They cannot be added to new configurations.</p>
        <ul className="list-inside list-disc text-muted-foreground">{historicalRules.map((rule, index) => <li key={`${rule.type}-${index}`}>{rule.type}</li>)}</ul>
      </div>}
      {(Object.keys(policyRuleLabels) as PolicyRuleType[]).filter((type) => !allowedRuleTypes || allowedRuleTypes.includes(type)).map((type) => {
        const randomLocked = type === "RANDOMIZE_QUESTIONS" && fixedQuestions;
        const rule = value.find((item) => item.type === type);
        const config = rule?.config;
        const errors = rule ? policyRuleErrors(rule) : {};
        if (type === "IP_RESTRICTION" || type === "CANDIDATE_AGREEMENT") {
          return <PolicyAccessFields key={type} type={type} rule={rule} disabled={disabled}
            onToggle={(enabled) => setEnabled(type, enabled)} onChange={(nextConfig) => replace(type, nextConfig)} />;
        }
        if (type === "INTERVIEW_RECORDING") {
          return <PolicyRecordingFields interviewOnly={targetType === "INTERVIEW"} key={type} rule={rule} disabled={disabled}
            onChange={(recordingConfig) => commit(rule
              ? value.map((item) => item.type === type ? { type, config: recordingConfig } : item)
              : [...value, { type, config: recordingConfig }])} />;
        }
        if (type === "SCORE_AGGREGATION") {
          if (!allowsSeveralAttempts(value)) return null;
          return <div key={type} className="space-y-3 rounded-lg border p-4">
            <Label className="font-normal" htmlFor="aggregation-mode">{policyRuleLabels[type]}</Label>
            <p className="text-sm text-muted-foreground">Candidates may attempt this assessment several times. Choose which score counts.</p>
            <select id="aggregation-mode" className={selectClass} disabled={disabled} value={String(config?.mode ?? "")} onChange={(event) => chooseAggregation(event.target.value)}>
              <option value="" disabled>Choose how the score is taken</option>
              {Object.entries(scoreAggregationModes).map(([mode, label]) => <option key={mode} value={mode}>{label}</option>)}
            </select>
            {!rule && <p role="alert" className="text-sm text-destructive">A choice is required when more than one attempt is allowed.</p>}
          </div>;
        }
        const visibility = type === "SCORE_VISIBILITY" || type === "ANSWER_VISIBILITY";
        const enabled = type === "ENTRY_VERIFICATION" ? config?.mode === "CODE"
          : visibility ? !!rule && config?.mode !== "NEVER" && config?.mode !== "MANUAL" : !!rule;
        const numericField = type === "ATTEMPT_LIMIT" ? "maxAttempts"
          : type === "LATE_ENTRY" && config?.mode === "GRACE_PERIOD" ? "graceMinutes" : null;
        return <div key={type} className={`space-y-3 rounded-lg border p-4 ${randomLocked ? "opacity-50" : ""}`}>
          <div className="flex items-center justify-between gap-3">
            <Label className="font-normal" htmlFor={`rule-${type}`}>{policyRuleLabels[type]}</Label>
            <Switch id={`rule-${type}`} checked={enabled && !randomLocked} disabled={disabled || randomLocked} onCheckedChange={(checked) => setEnabled(type, checked)} />
          </div>
          {randomLocked && <p className="text-sm text-muted-foreground">All question slots are already filled by required questions.</p>}
          {type === "ENTRY_VERIFICATION" && <p className="text-sm text-muted-foreground">Candidates must enter a code that a teacher issues for them before the exam opens.</p>}
          {visibility && <p className="text-sm text-muted-foreground">
            {rule && enabled && config?.mode !== "AFTER_SUBMIT"
              ? `Saved setting: ${describePolicyRule(rule)}. Turn off and on to show after submission.`
              : `Show ${type === "SCORE_VISIBILITY" ? "scores" : "correct answers and explanations"} in the report after submission.`}
          </p>}
          {rule && <fieldset disabled={disabled} className="space-y-3">
            {type === "LATE_ENTRY" && <div className="grid gap-2"><Label className="font-normal" htmlFor="late-mode">Late-entry mode</Label>
              <select id="late-mode" className={selectClass} value={String(config?.mode)} onChange={(event) => replace(type,
                event.target.value === "GRACE_PERIOD" ? { mode: "GRACE_PERIOD", graceMinutes: 15 } : { mode: "ALLOW_UNTIL_CLOSE" })}>
                <option value="GRACE_PERIOD">Within a grace period</option><option value="ALLOW_UNTIL_CLOSE">Until closing time</option>
              </select></div>}
            {numericField && <div className="grid gap-2"><Label className="font-normal" htmlFor={`value-${type}`}>
              {type === "ATTEMPT_LIMIT" ? "Maximum attempts" : "Grace period (minutes)"}</Label>
              <NumericInput id={`value-${type}`} value={typeof config?.[numericField] === "number" ? config[numericField] as number : ""}
                aria-invalid={!!errors[numericField]} aria-describedby={errors[numericField] ? `error-${type}` : undefined}
                min={1} max={2147483647} step={1} required onValueChange={(number) => replace(type, { ...config, [numericField]: number === "" ? null : number })} />
              {errors[numericField] && <p id={`error-${type}`} role="alert" className="text-sm text-destructive">{errors[numericField]}</p>}</div>}
            {(errors.config || errors.mode) && <p role="alert" className="text-sm text-destructive">{errors.config || errors.mode}</p>}
          </fieldset>}
        </div>;
      })}
    </CardContent>
  </Card>;
}
