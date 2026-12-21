import type { InterviewResultPolicy, PolicyRule } from "../types/exam-policy";
import { deliveries, resultFields, resultPreset } from "../utils/interview-results";

type Config = NonNullable<PolicyRule["config"]>;
const selectClass = "mt-1 h-9 w-full rounded-md border border-input bg-background px-2 text-sm";

export function InterviewResultFields({ config, onChange, error }: {
  config: Config;
  onChange: (config: Config) => void;
  error?: string;
}) {
  const policy = config.resultPolicy as InterviewResultPolicy | undefined;
  const replay = config.allowCandidateReplay === true;
  const defaults = resultPreset("Technical interview");
  const value = { ...defaults, ...policy };
  const visible = Array.isArray(value.visible) ? value.visible : [];
  const update = (change: Partial<InterviewResultPolicy>) => onChange({ ...config, resultPolicy: { ...value, ...change } });
  const preset = (name: string) => {
    const resultPolicy = resultPreset(name);
    const record = !!(config.saveAudioRecording || config.saveVideoRecording);
    if (!record) resultPolicy.visible = resultPolicy.visible.filter(key => key !== "REPLAY");
    onChange({ ...config, resultPolicy, allowCandidateReplay: resultPolicy.visible.includes("REPLAY") });
  };
  return <div className="space-y-4 border-t pt-4 text-sm">
    <div className="flex flex-wrap items-center justify-between gap-2">
      <h3 className="font-semibold">Interview results</h3>
      <select className="h-9 rounded-md border bg-background px-2" aria-label="Apply result preset"
        value="" onChange={event => preset(event.target.value)}>
        <option disabled value="">Apply preset</option>
        {["Technical interview", "Course audit", "Mock interview"].map(name => <option key={name}>{name}</option>)}
      </select>
    </div>
    {!policy && <p className="text-muted-foreground">Existing settings remain in effect until you apply a preset.</p>}
    {policy && <>
      <div className="grid gap-3 sm:grid-cols-3">
        <label>Approval<select className={selectClass} value={value.approval}
          onChange={e => update({ approval: e.target.value as InterviewResultPolicy["approval"] })}>
          <option value="MANUAL">Interviewer review</option><option value="AUTO">Automatic</option>
        </select></label>
        <label>Result delivery<select className={selectClass} value={value.delivery}
          onChange={e => update({ delivery: e.target.value as InterviewResultPolicy["delivery"] })}>
          {Object.entries(deliveries).map(([key, label]) => <option key={key} value={key}>{label}</option>)}
        </select></label>
        <label>Result link<select className={selectClass} value={value.linkDays} disabled={value.delivery === "DISABLED"}
          onChange={e => update({ linkDays: Number(e.target.value) })}>
          {[7, 14, 30].map(n => <option key={n} value={n}>{n} days</option>)}
        </select></label>
      </div>
      {value.delivery !== "DISABLED" && <fieldset>
        <legend className="mb-2 font-medium">Visible to candidates</legend>
        <div className="grid gap-3 sm:grid-cols-2 md:grid-cols-3">
          {Object.entries(resultFields).map(([key, label]) => <label key={key} className="flex items-center gap-2">
            <input type="checkbox" className="size-4 accent-primary" checked={visible.includes(key)} disabled={key === "REPLAY" && !replay}
              onChange={e => update({ visible: e.target.checked ? [...visible, key] : visible.filter(item => item !== key) })} />
            {label}
          </label>)}
        </div>
      </fieldset>}
      {!!(config.saveAudioRecording || config.saveVideoRecording) && <div className="grid items-end gap-3 sm:grid-cols-3">
        <label>Keep recordings<select className={selectClass} value={value.retentionDays}
          onChange={e => update({ retentionDays: Number(e.target.value), replayDays: Math.min(value.replayDays, Number(e.target.value)) })}>
          {Array.from({ length: 21 }, (_, i) => <option key={i} value={i + 1}>{i + 1} {i ? "days" : "day"}</option>)}
        </select></label>
        <label>Candidate replay<select className={selectClass} disabled={!replay} value={value.replayDays}
          onChange={e => update({ replayDays: Number(e.target.value) })}>
          {Array.from({ length: Math.min(7, value.retentionDays) }, (_, i) => <option key={i} value={i + 1}>{i + 1} {i ? "days" : "day"}</option>)}
        </select></label>
        <label className="flex min-h-9 items-center gap-2"><input type="checkbox" className="size-4 accent-primary"
          checked={value.download} disabled={!replay} onChange={e => update({ download: e.target.checked })} />Allow recording download</label>
      </div>}
    </>}
    {error && <p className="text-destructive" role="alert">{error}</p>}
  </div>;
}
