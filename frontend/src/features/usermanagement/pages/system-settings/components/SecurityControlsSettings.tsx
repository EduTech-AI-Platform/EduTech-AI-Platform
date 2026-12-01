import { securityRules } from "../../../validation/security.validation";
import { useFormValidation } from "@/shared/validation/useFormValidation";
import { FormValidationSummary } from "@/shared/validation/FormValidationSummary";
import { FieldError } from "@/shared/components/datatable/modal/form/FieldError";
import { securitySettingApi } from "@/features/usermanagement/api";
import type { SecuritySettingDTO } from "@/features/usermanagement/types";
import { FormActions, FormBody, FormFrame } from "@/shared/components/form/FormLayout";
import { Button } from "@/shared/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/shared/components/ui/card";
import { Input } from "@/shared/components/ui/input";
import { Label } from "@/shared/components/ui/label";
import { Switch } from "@/shared/components/ui/switch";
import { useNotificationListener } from "@/shared/notification";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { CheckCircle2, Gauge, RotateCcw, ShieldAlert } from "lucide-react";
import { useEffect, useState } from "react";
import { toast } from "sonner";

export function SecurityControlsSettings() {
  const validation = useFormValidation();
  const queryClient = useQueryClient();

  const { data: initialSettings, isLoading } = useQuery({
    queryKey: ["security-settings"],
    queryFn: () => securitySettingApi.get(),
  });

  useNotificationListener("SYSTEM_SETTINGS_UPDATED", () => {
    queryClient.invalidateQueries({ queryKey: ["security-settings"] });
  });

  const [form, setForm] = useState<SecuritySettingDTO>({
    rateLimitEnabled: true,
    rateLimitWindowSeconds: 60,
    rateLimitWarningThreshold: 60,
    rateLimitBlockThreshold: 120,
    rateLimitCooldownSeconds: 120,
    rateLimitWarningCooldownSeconds: 30,
    maxFailedLoginAttempts: 5,
    lockoutDurationMinutes: 15,
  });

  useEffect(() => {
    if (initialSettings) {
      setForm({
        id: initialSettings.id,
        rateLimitEnabled: initialSettings.rateLimitEnabled ?? true,
        rateLimitWindowSeconds: initialSettings.rateLimitWindowSeconds ?? 60,
        rateLimitWarningThreshold: initialSettings.rateLimitWarningThreshold ?? 60,
        rateLimitBlockThreshold: initialSettings.rateLimitBlockThreshold ?? 120,
        rateLimitCooldownSeconds: initialSettings.rateLimitCooldownSeconds ?? 120,
        rateLimitWarningCooldownSeconds: initialSettings.rateLimitWarningCooldownSeconds ?? 30,
        maxFailedLoginAttempts: initialSettings.maxFailedLoginAttempts ?? 5,
        lockoutDurationMinutes: initialSettings.lockoutDurationMinutes ?? 15,
      });
    }
  }, [initialSettings]);

  const updateMutation = useMutation({
    mutationFn: (payload: SecuritySettingDTO) => securitySettingApi.update(payload),
    onSuccess: (updated) => {
      queryClient.setQueryData(["security-settings"], updated);
      toast.success("Security and rate limit settings updated successfully.");
    },
    onError: (err: any) => {
      validation.capture(err);
      toast.error(err?.response?.data?.message || "Failed to update security settings.");
    },
  });

  const handleReset = () => {
    if (initialSettings) {
      setForm({ ...initialSettings });
      toast.info("Changes discarded.");
    }
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    if (updateMutation.isPending || !validation.check({ ...form }, securityRules, e.currentTarget as HTMLFormElement)) return;

    if (form.rateLimitWarningThreshold >= form.rateLimitBlockThreshold) {
      toast.error("Warning threshold must be strictly less than the block threshold.");
      return;
    }

    updateMutation.mutate(form);
  };

  if (isLoading) {
    return (
      <Card className="border shadow-xs">
        <CardContent className="p-8 text-center text-sm text-muted-foreground">
          Loading security controls...
        </CardContent>
      </Card>
    );
  }

  return (
    <FormFrame onSubmit={handleSave} className="um-form"><FormBody><FormValidationSummary errors={validation.errors} />
      <Card className="border shadow-xs">
        <CardHeader className="pb-4">
          <div className="flex items-center gap-2">
            <Gauge className="h-5 w-5 text-primary" />
            <CardTitle className="text-lg font-semibold">API Rate Limiting & Abuse Detection</CardTitle>
          </div>
          <CardDescription>
            Configure real-time frequency inspection, automated live warning alerts, and temporary blocking thresholds.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-6">
          <div className="flex items-center justify-between rounded-lg border p-4 bg-muted/20">
            <div className="space-y-0.5">
              <Label className="text-sm font-medium">Enable Rate Limiting & Abuse Detection</Label>
              <p className="text-xs text-muted-foreground">
                When enabled, incoming API requests are inspected in sliding windows with real-time WebSocket alerts.
              </p>
            </div>
            <Switch
              checked={form.rateLimitEnabled}
              onCheckedChange={(checked) => setForm((prev) => ({ ...prev, rateLimitEnabled: checked }))}
            />
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label htmlFor="windowSeconds">Inspection Window (Seconds)</Label>
              <Input name="rateLimitWindowSeconds" aria-invalid={!!validation.errors["rateLimitWindowSeconds"]?.length} aria-describedby={validation.errors["rateLimitWindowSeconds"]?.length ? "rateLimitWindowSeconds-error" : undefined} maxLength={securityRules["rateLimitWindowSeconds"]?.maxLength}
                id="windowSeconds"
                type="number"
                min={10}
                max={3600}
                value={form.rateLimitWindowSeconds}
                onChange={(e) => { setForm((prev) => ({ ...prev, rateLimitWindowSeconds: Number(e.target.value) })); validation.clear("rateLimitWindowSeconds"); }}
              /><FieldError id="rateLimitWindowSeconds-error" errors={validation.errors["rateLimitWindowSeconds"]} />
              <p className="text-[11px] text-muted-foreground">Rolling duration used to calculate request velocity (default: 60s).</p>
            </div>

            <div className="space-y-2">
              <Label htmlFor="warningThreshold">Warning Threshold (Requests)</Label>
              <Input name="rateLimitWarningThreshold" aria-invalid={!!validation.errors["rateLimitWarningThreshold"]?.length} aria-describedby={validation.errors["rateLimitWarningThreshold"]?.length ? "rateLimitWarningThreshold-error" : undefined} maxLength={securityRules["rateLimitWarningThreshold"]?.maxLength}
                id="warningThreshold"
                type="number"
                min={5}
                max={10000}
                value={form.rateLimitWarningThreshold}
                onChange={(e) => { setForm((prev) => ({ ...prev, rateLimitWarningThreshold: Number(e.target.value) })); validation.clear("rateLimitWarningThreshold"); }}
              /><FieldError id="rateLimitWarningThreshold-error" errors={validation.errors["rateLimitWarningThreshold"]} />
              <p className="text-[11px] text-muted-foreground">Dispatches a live warning WebSocket alert to the client.</p>
            </div>

            <div className="space-y-2">
              <Label htmlFor="blockThreshold">Block Threshold (Requests)</Label>
              <Input name="rateLimitBlockThreshold" aria-invalid={!!validation.errors["rateLimitBlockThreshold"]?.length} aria-describedby={validation.errors["rateLimitBlockThreshold"]?.length ? "rateLimitBlockThreshold-error" : undefined} maxLength={securityRules["rateLimitBlockThreshold"]?.maxLength}
                id="blockThreshold"
                type="number"
                min={10}
                max={20000}
                value={form.rateLimitBlockThreshold}
                onChange={(e) => { setForm((prev) => ({ ...prev, rateLimitBlockThreshold: Number(e.target.value) })); validation.clear("rateLimitBlockThreshold"); }}
              /><FieldError id="rateLimitBlockThreshold-error" errors={validation.errors["rateLimitBlockThreshold"]} />
              <p className="text-[11px] text-muted-foreground">Immediately restricts requests (HTTP 429) and alerts administrators.</p>
            </div>

            <div className="space-y-2">
              <Label htmlFor="cooldownSeconds">Block Cooldown (Seconds)</Label>
              <Input name="rateLimitCooldownSeconds" aria-invalid={!!validation.errors["rateLimitCooldownSeconds"]?.length} aria-describedby={validation.errors["rateLimitCooldownSeconds"]?.length ? "rateLimitCooldownSeconds-error" : undefined} maxLength={securityRules["rateLimitCooldownSeconds"]?.maxLength}
                id="cooldownSeconds"
                type="number"
                min={10}
                max={86400}
                value={form.rateLimitCooldownSeconds}
                onChange={(e) => { setForm((prev) => ({ ...prev, rateLimitCooldownSeconds: Number(e.target.value) })); validation.clear("rateLimitCooldownSeconds"); }}
              /><FieldError id="rateLimitCooldownSeconds-error" errors={validation.errors["rateLimitCooldownSeconds"]} />
              <p className="text-[11px] text-muted-foreground">How long the client remains restricted once the block threshold is reached.</p>
            </div>
          </div>
        </CardContent>
      </Card>

      <Card className="border shadow-xs">
        <CardHeader className="pb-4">
          <div className="flex items-center gap-2">
            <ShieldAlert className="h-5 w-5 text-primary" />
            <CardTitle className="text-lg font-semibold">Login Security & Brute Force Lockout</CardTitle>
          </div>
          <CardDescription>
            Control the maximum failed password attempts allowed before an account is locked and restricted.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label htmlFor="maxFailedLoginAttempts">Max Failed Password Attempts</Label>
              <Input name="maxFailedLoginAttempts" aria-invalid={!!validation.errors["maxFailedLoginAttempts"]?.length} aria-describedby={validation.errors["maxFailedLoginAttempts"]?.length ? "maxFailedLoginAttempts-error" : undefined} maxLength={securityRules["maxFailedLoginAttempts"]?.maxLength}
                id="maxFailedLoginAttempts"
                type="number"
                min={3}
                max={20}
                value={form.maxFailedLoginAttempts}
                onChange={(e) => { setForm((prev) => ({ ...prev, maxFailedLoginAttempts: Number(e.target.value) })); validation.clear("maxFailedLoginAttempts"); }}
              /><FieldError id="maxFailedLoginAttempts-error" errors={validation.errors["maxFailedLoginAttempts"]} />
              <p className="text-[11px] text-muted-foreground">
                Number of incorrect password attempts before the account is temporarily locked (default: 5).
              </p>
            </div>

            <div className="space-y-2">
              <Label htmlFor="lockoutDurationMinutes">Lockout Duration (Minutes)</Label>
              <Input name="lockoutDurationMinutes" aria-invalid={!!validation.errors["lockoutDurationMinutes"]?.length} aria-describedby={validation.errors["lockoutDurationMinutes"]?.length ? "lockoutDurationMinutes-error" : undefined} maxLength={securityRules["lockoutDurationMinutes"]?.maxLength}
                id="lockoutDurationMinutes"
                type="number"
                min={1}
                max={1440}
                value={form.lockoutDurationMinutes}
                onChange={(e) => { setForm((prev) => ({ ...prev, lockoutDurationMinutes: Number(e.target.value) })); validation.clear("lockoutDurationMinutes"); }}
              /><FieldError id="lockoutDurationMinutes-error" errors={validation.errors["lockoutDurationMinutes"]} />
              <p className="text-[11px] text-muted-foreground">
                Duration the user cannot log in after reaching the maximum failed attempts (default: 15 min).
              </p>
            </div>
          </div>
        </CardContent>

      </Card>
    </FormBody><FormActions>
          <Button
            type="button"
            variant="outline"
            onClick={handleReset}
            disabled={updateMutation.isPending}
            className="cursor-pointer"
          >
            <RotateCcw className="mr-2 h-4 w-4" />
            Discard Changes
          </Button>
          <Button
            type="submit"
            disabled={updateMutation.isPending}
            className="cursor-pointer"
          >
            <CheckCircle2 className="mr-2 h-4 w-4" />
            {updateMutation.isPending ? "Saving..." : "Save Security Controls"}
          </Button>
        </FormActions></FormFrame>
  );
}
