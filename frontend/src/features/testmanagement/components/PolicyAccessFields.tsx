import { Label } from "@/shared/components/ui/label";
import { Switch } from "@/shared/components/ui/switch";
import { Textarea } from "@/shared/components/ui/textarea";
import type { PolicyRule } from "../types/exam-policy";
import { policyRuleErrors, policyRuleLabels } from "../utils/exam-policy.utils";

export function PolicyAccessFields({ type, rule, disabled, onToggle, onChange }: {
  type: "IP_RESTRICTION" | "CANDIDATE_AGREEMENT";
  rule?: PolicyRule;
  disabled: boolean;
  onToggle: (enabled: boolean) => void;
  onChange: (config: PolicyRule["config"]) => void;
}) {
  const isNetwork = type === "IP_RESTRICTION";
  const errors = rule ? policyRuleErrors(rule) : {};
  const error = errors.config || errors.allowedNetworks || errors.text;
  const value = isNetwork
    ? Array.isArray(rule?.config?.allowedNetworks) ? rule.config.allowedNetworks.join("\n") : ""
    : typeof rule?.config?.text === "string" ? rule.config.text : "";
  return <div className="min-w-0 space-y-3 rounded-lg border p-4">
    <div className="flex items-center justify-between gap-3">
      <Label className="font-normal" htmlFor={`rule-${type}`}>{policyRuleLabels[type]}</Label>
      <Switch id={`rule-${type}`} checked={!!rule} disabled={disabled} onCheckedChange={onToggle} />
    </div>
    <p id={`notice-${type}`} className="text-sm text-muted-foreground">{isNetwork
      ? "Interview candidates must connect from an allowed network. Assessment IP checks are not enforced yet."
      : "Interview candidates are asked to accept this agreement. Assessment acceptance is not collected yet."}</p>
    {rule && <fieldset disabled={disabled} className="min-w-0 space-y-2">
      <Label className="font-normal" htmlFor={`value-${type}`}>{isNetwork ? "Allowed IP addresses and networks" : "Agreement text"}</Label>
      <Textarea id={`value-${type}`} rows={4} value={value} required
        className="mt-2 w-full resize-y [overflow-wrap:anywhere]"
        placeholder={isNetwork ? "192.0.2.10\n192.0.2.0/24\n2001:db8::/32" : "Enter the candidate agreement as plain text."}
        aria-invalid={!!error} aria-describedby={`notice-${type} hint-${type}${error ? ` error-${type}` : ""}`}
        onChange={(event) => onChange(isNetwork
          ? { ...rule.config, allowedNetworks: event.target.value.split(/\r?\n/) }
          : { ...rule.config, text: event.target.value })} />
      <p id={`hint-${type}`} className="text-xs text-muted-foreground">{isNetwork
        ? "One IPv4, IPv6 or CIDR per line. Blank lines are ignored; duplicates are removed when saved. No hostnames or wildcards."
        : "Plain text only. Formatting and HTML are displayed as text. This content is saved with the policy version."}</p>
      {error && <p id={`error-${type}`} role="alert" className="text-sm text-destructive">{error}</p>}
    </fieldset>}
  </div>;
}
