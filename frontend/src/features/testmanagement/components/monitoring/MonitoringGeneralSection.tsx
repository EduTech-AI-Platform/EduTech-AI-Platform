import type { MonitoringConfigForm } from "@/features/testmanagement/types";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/shared/components/ui/card";
import { Input } from "@/shared/components/ui/input";
import { Label } from "@/shared/components/ui/label";
import { Switch } from "@/shared/components/ui/switch";
import { Textarea } from "@/shared/components/ui/textarea";

type MonitoringGeneralSectionProps = {
  form: MonitoringConfigForm;
  onChange: <K extends keyof MonitoringConfigForm>(key: K, value: MonitoringConfigForm[K]) => void;
};

const fieldClassName = "space-y-2";

export function MonitoringGeneralSection({ form, onChange }: MonitoringGeneralSectionProps) {
  return (
    <Card>
      <CardHeader>
        <CardTitle>General settings</CardTitle>
        <CardDescription>Choose the assessment and monitoring behavior.</CardDescription>
      </CardHeader>
      <CardContent className="space-y-6">
        <div className="grid gap-5 md:grid-cols-2">
          <div className={fieldClassName}>
            <Label htmlFor="monitoring-assessment-id">Assessment UUID</Label>
            <Input
              id="monitoring-assessment-id"
              value={form.assessmentId}
              onChange={(event) => onChange("assessmentId", event.target.value)}
              placeholder="xxxxxxxx-xxxx-xxxx-xxxx-xxxxxxxxxxxx"
              autoComplete="off"
              required
            />
            <p className="text-xs text-muted-foreground">Use the UUID of the assessment this policy belongs to.</p>
          </div>

          <div className="grid gap-5 sm:grid-cols-2">
            <div className="flex items-start justify-between gap-3 rounded-lg border p-4">
              <div className="space-y-1">
                <Label htmlFor="monitoring-enabled">Monitoring</Label>
                <p className="text-xs text-muted-foreground">Detect configured activity during an attempt.</p>
              </div>
              <Switch
                id="monitoring-enabled"
                checked={form.enabled}
                onCheckedChange={(checked) => onChange("enabled", checked)}
              />
            </div>
          </div>

          <div className={fieldClassName}>
            <Label htmlFor="monitoring-responsible-user">Responsible user ID <span className="font-normal text-muted-foreground">(optional)</span></Label>
            <Input
              id="monitoring-responsible-user"
              type="number"
              min="0"
              step="1"
              value={form.responsibleUserId}
              onChange={(event) => onChange("responsibleUserId", event.target.value)}
              placeholder="Leave empty to assign later"
            />
          </div>

          <div className={fieldClassName}>
            <Label htmlFor="monitoring-pause-level">Pause attempt at</Label>
            <select
              id="monitoring-pause-level"
              value={form.pauseAtLevel}
              onChange={(event) => onChange("pauseAtLevel", event.target.value as MonitoringConfigForm["pauseAtLevel"])}
              className="border-input bg-background h-9 w-full rounded-md border px-3 text-sm shadow-xs outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50 disabled:cursor-not-allowed disabled:opacity-50"
            >
              <option value="">Never pause automatically</option>
              <option value="LOW">LOW</option>
              <option value="MEDIUM">MEDIUM</option>
              <option value="HIGH">HIGH</option>
              <option value="CRITICAL">CRITICAL</option>
            </select>
            <p className="text-xs text-muted-foreground">Automatic pause requires an enabled screen exit rule.</p>
          </div>

          <div className={`${fieldClassName} md:col-span-2`}>
            <Label htmlFor="monitoring-notice-content">Candidate notice <span className="font-normal text-muted-foreground">(optional)</span></Label>
            <Textarea
              id="monitoring-notice-content"
              value={form.noticeContent}
              onChange={(event) => onChange("noticeContent", event.target.value)}
              placeholder="Explain what candidates should know about monitoring."
              rows={3}
            />
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
