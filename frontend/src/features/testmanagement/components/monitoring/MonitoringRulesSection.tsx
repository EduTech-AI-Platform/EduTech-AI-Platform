import type { MonitoringRuleForm, ViolationLevel } from "@/features/testmanagement/types";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/shared/components/ui/card";
import { Input } from "@/shared/components/ui/input";
import { Label } from "@/shared/components/ui/label";
import { Switch } from "@/shared/components/ui/switch";

type MonitoringRulesSectionProps = {
  rules: MonitoringRuleForm[];
  totalViolationLevelThresholds: Record<ViolationLevel, string>;
  onChange: (rules: MonitoringRuleForm[]) => void;
  onTotalViolationThresholdChange: (level: ViolationLevel, threshold: string) => void;
};

const levels: ViolationLevel[] = ["LOW", "MEDIUM", "HIGH", "CRITICAL"];

export function MonitoringRulesSection({
  rules,
  totalViolationLevelThresholds,
  onChange,
  onTotalViolationThresholdChange,
}: MonitoringRulesSectionProps) {
  const updateRule = (index: number, patch: Partial<MonitoringRuleForm>) => {
    onChange(rules.map((rule, ruleIndex) => ruleIndex === index ? { ...rule, ...patch } : rule));
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle>Detection rules</CardTitle>
        <CardDescription>All enabled activities add to one Total Violations count. The four levels use thresholds on that same counter.</CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <section className="grid gap-2 rounded-xl border p-4 sm:grid-cols-2 xl:grid-cols-4">
          {levels.map((level) => <div key={level} className="space-y-2 rounded-lg border p-2.5">
            <Label htmlFor={`monitoring-total-violations-${level.toLowerCase()}`} className="flex justify-center text-xs">{level}</Label>
            <Input id={`monitoring-total-violations-${level.toLowerCase()}`} type="number" min="1" max="1000000" step="1"
              value={totalViolationLevelThresholds[level]}
              onChange={(event) => onTotalViolationThresholdChange(level, event.target.value)} required />
            <p className="text-center text-[10px] text-muted-foreground">violation(s)</p>
          </div>)}
        </section>
        {rules.map((rule, index) => rule.anomalyType === "SCREEN_EXIT" ? null : (
          <section key={rule.anomalyType} className="space-y-4 rounded-xl border p-4 sm:p-5">
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div className="space-y-1">
                <h3 className="font-medium text-foreground">
                  Copy/Paste
                </h3>
                <p className="text-sm text-muted-foreground">
                  Each copy or paste attempt adds one to Total Violations.
                </p>
              </div>
              <div className="flex items-center gap-3">
                <Label htmlFor={`monitoring-rule-${rule.anomalyType}`} className="text-sm">{rule.enabled ? "Enabled" : "Disabled"}</Label>
                <Switch
                  id={`monitoring-rule-${rule.anomalyType}`}
                  checked={rule.enabled}
                  onCheckedChange={(enabled) => updateRule(index, { enabled })}
                />
              </div>
            </div>

          </section>
        ))}
        {rules.length === 0 && (
          <p className="rounded-lg border border-dashed p-5 text-sm text-muted-foreground">
            No detection rules are configured.
          </p>
        )}
      </CardContent>
    </Card>
  );
}
