import type { PolicyRule, PolicyRuleType } from "../types/exam-policy";
import { newPolicyRule, policyRuleErrors, policyRuleLabels, visibilityModes } from "../utils/exam-policy.utils";
import { fromDateTimeInput, toDateTimeInput } from "../utils/assessment.utils";
import { NumericInput } from "./NumericInput";
import { PolicyScoringFields } from "./PolicyScoringFields";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/shared/components/ui/card";
import { Switch } from "@/shared/components/ui/switch";
import { Input } from "@/shared/components/ui/input";
import { Label } from "@/shared/components/ui/label";

const selectClass = "h-9 w-full rounded-md border border-input bg-background px-3 text-sm";
export function PolicyRulesEditor({ value, onChange, disabled = false, tenantId }: {
  value: PolicyRule[]; onChange: (rules: PolicyRule[]) => void; disabled?: boolean; tenantId?: number;
}) {
  const replace = (type: PolicyRuleType, config: PolicyRule["config"]) =>
    onChange(value.map((rule) => rule.type === type ? { type, config } : rule));
  return <Card>
    <CardHeader><CardTitle className="text-base font-semibold">Rule configuration</CardTitle><CardDescription>Select the rules to apply. Leave Attempt limit off to allow unlimited attempts.</CardDescription></CardHeader>
    <CardContent className="grid gap-4 md:grid-cols-2">
      {(Object.keys(policyRuleLabels) as PolicyRuleType[]).filter((type) => type !== "MONITOR_TAB_SWITCH").map((type) => {
        const rule = value.find((item) => item.type === type);
        const config = rule?.config;
        const errors = rule ? policyRuleErrors(rule) : {};
        const numericField = type === "ATTEMPT_LIMIT" ? "maxAttempts" : type === "HANDLE_VIOLATION" ? "threshold"
          : type === "LATE_ENTRY" && config?.mode === "GRACE_PERIOD" ? "graceMinutes" : null;
        return <div key={type} className="space-y-3 rounded-lg border p-4">
          <div className="flex items-center justify-between gap-3">
            <Label className="font-normal" htmlFor={`rule-${type}`}>{policyRuleLabels[type]}</Label>
            <Switch id={`rule-${type}`} checked={!!rule} disabled={disabled} onCheckedChange={(checked) =>
              onChange(checked ? [...value, newPolicyRule(type)] : value.filter((item) => item.type !== type))} />
          </div>
          {rule && <fieldset disabled={disabled} className="space-y-3">
            {type === "SCORING" && <PolicyScoringFields key={tenantId} tenantId={tenantId} config={config ?? null} onChange={(next) => replace(type, next)} />}
            {type === "LATE_ENTRY" && <div className="grid gap-2"><Label className="font-normal" htmlFor="late-mode">Late-entry mode</Label>
              <select id="late-mode" className={selectClass} value={String(config?.mode)} onChange={(event) => replace(type,
                event.target.value === "GRACE_PERIOD" ? { mode: "GRACE_PERIOD", graceMinutes: 15 } : { mode: "ALLOW_UNTIL_CLOSE" })}>
                <option value="GRACE_PERIOD">Within a grace period</option><option value="ALLOW_UNTIL_CLOSE">Until closing time</option>
              </select></div>}
            {type === "HANDLE_VIOLATION" && <div className="grid gap-2"><Label className="font-normal" htmlFor="violation-action">Action</Label>
              <select id="violation-action" className={selectClass} value={String(config?.action)} onChange={(event) => replace(type, { ...config, action: event.target.value })}>
                <option value="MANUAL_REVIEW">Record for manual review</option><option value="AUTO_SUBMIT">Stop and submit current answers</option><option value="TERMINATE_ATTEMPT">End attempt and discard results</option>
              </select></div>}
            {numericField && <div className="grid gap-2"><Label className="font-normal" htmlFor={`value-${type}`}>
              {type === "ATTEMPT_LIMIT" ? "Maximum attempts" : type === "LATE_ENTRY" ? "Grace period (minutes)" : "Violation threshold"}</Label>
              <NumericInput id={`value-${type}`} value={typeof config?.[numericField] === "number" ? config[numericField] as number : ""}
                aria-invalid={!!errors[numericField]} aria-describedby={errors[numericField] ? `error-${type}` : undefined}
                min={1} max={2147483647} step={1} required onValueChange={(number) => replace(type, { ...config, [numericField]: number === "" ? null : number })} />
              {errors[numericField] && <p id={`error-${type}`} role="alert" className="text-sm text-destructive">{errors[numericField]}</p>}</div>}
            {(type === "SCORE_VISIBILITY" || type === "ANSWER_VISIBILITY") && <>
              <div className="grid gap-2"><Label className="font-normal" htmlFor={`mode-${type}`}>Release mode</Label>
                <select id={`mode-${type}`} className={selectClass} value={String(config?.mode)} onChange={(event) => replace(type, { mode: event.target.value })}>
                  {Object.entries(visibilityModes).map(([mode, label]) => <option key={mode} value={mode}>{label}</option>)}
                </select></div>
              {config?.mode === "AT_TIME" && <div className="grid gap-2"><Label className="font-normal" htmlFor={`release-${type}`}>Date and time (your local timezone)</Label>
                <Input id={`release-${type}`} type="datetime-local" required value={toDateTimeInput(config.releaseAt as string)}
                  aria-invalid={!!errors.releaseAt} aria-describedby={errors.releaseAt ? `error-${type}-release` : undefined}
                  onChange={(event) => replace(type, { ...config, releaseAt: fromDateTimeInput(event.target.value) })} />
                {errors.releaseAt && <p id={`error-${type}-release`} role="alert" className="text-sm text-destructive">{errors.releaseAt}</p>}</div>}
            </>}
            {(errors.config || errors.mode || errors.action) && <p role="alert" className="text-sm text-destructive">{errors.config || errors.mode || errors.action}</p>}
          </fieldset>}
        </div>;
      })}
    </CardContent>
  </Card>;
}
