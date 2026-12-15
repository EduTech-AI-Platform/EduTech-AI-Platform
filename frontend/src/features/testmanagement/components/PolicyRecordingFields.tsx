import { Label } from "@/shared/components/ui/label";
import { Switch } from "@/shared/components/ui/switch";
import type { PolicyRule } from "../types/exam-policy";
import { newPolicyRule, policyRuleErrors } from "../utils/exam-policy.utils";
import { NumericInput } from "./NumericInput";

export function PolicyRecordingFields({ rule, disabled, onChange }: {
  rule?: PolicyRule;
  disabled: boolean;
  onChange: (config: NonNullable<PolicyRule["config"]>) => void;
}) {
  const config = rule?.config ?? newPolicyRule("INTERVIEW_RECORDING").config!;
  const recordingEnabled = config.saveVideoRecording === true || config.saveAudioRecording === true;
  const errors = rule ? policyRuleErrors(rule) : {};
  const toggle = (field: string, checked: boolean) => {
    const updated = { ...config, [field]: checked };
    if (!updated.saveVideoRecording && !updated.saveAudioRecording) updated.compressAfterDays = null;
    onChange(updated);
  };

  return <fieldset disabled={disabled} className="flex flex-col gap-4 rounded-lg border p-4 md:col-span-2">
    <legend className="px-1 text-sm font-medium">AI interview recording</legend>
    {([
      ["saveVideoRecording", "Save Video Recording", "Save screen video for the full interview."],
      ["saveAudioRecording", "Save Audio Recording", "Save answer audio for each question."],
    ] as const).map(([field, label, description]) => <div key={field} className="flex flex-col gap-1">
      <div className="flex items-center justify-between gap-3">
        <Label htmlFor={`recording-${field}`}>{label}</Label>
        <Switch id={`recording-${field}`} checked={config[field] === true} disabled={disabled}
          aria-invalid={!!errors[field]} aria-describedby={errors[field]
            ? `recording-help-${field} recording-error-${field}` : `recording-help-${field}`}
          onCheckedChange={(checked) => toggle(field, checked)} />
      </div>
      <p id={`recording-help-${field}`} className="text-sm text-muted-foreground">{description}</p>
      {errors[field] && <p id={`recording-error-${field}`} role="alert" className="text-sm text-destructive">{errors[field]}</p>}
    </div>)}
    <div className="flex flex-col gap-2">
      <Label htmlFor="recording-compress-days">Compress After Days</Label>
      <NumericInput id="recording-compress-days" value={typeof config.compressAfterDays === "number" ? config.compressAfterDays : ""}
        disabled={disabled || !recordingEnabled} required={recordingEnabled} min={1} max={2147483647} step={1}
        aria-invalid={!!errors.compressAfterDays} aria-describedby={errors.compressAfterDays
          ? "recording-days-help recording-days-error" : "recording-days-help"}
        onValueChange={(days) => onChange({ ...config, compressAfterDays: days === "" ? null : days })} />
      <p id="recording-days-help" className="text-sm text-muted-foreground">{recordingEnabled
        ? "Number of days after saving before recordings are eligible for compression."
        : "Enable video or audio saving to set the compression delay."}</p>
      {errors.compressAfterDays && <p id="recording-days-error" role="alert" className="text-sm text-destructive">{errors.compressAfterDays}</p>}
      {errors.config && <p role="alert" className="text-sm text-destructive">{errors.config}</p>}
    </div>
  </fieldset>;
}
