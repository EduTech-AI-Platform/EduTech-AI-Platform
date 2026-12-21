import { passwordPolicyRules } from "../../../validation/security.validation";
import { useFormValidation } from "@/shared/validation/useFormValidation";
import { FormValidationSummary } from "@/shared/validation/FormValidationSummary";
import { FieldError } from "@/shared/components/datatable/modal/form/FieldError";
import { passwordPolicyApi } from "@/features/usermanagement/api";
import type { PasswordPolicyDTO } from "@/features/usermanagement/types/password-policy";
import { FormActions, FormBody, FormFrame } from "@/shared/components/form/FormLayout";
import { Button } from "@/shared/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/shared/components/ui/card";
import { Input } from "@/shared/components/ui/input";
import { Label } from "@/shared/components/ui/label";
import { Switch } from "@/shared/components/ui/switch";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { CheckCircle2, Info, RotateCcw, ShieldCheck } from "lucide-react";
import { useEffect, useState } from "react";
import { toast } from "sonner";

export function PasswordPolicySettings() {
  const validation = useFormValidation();
  const queryClient = useQueryClient();

  const { data: initialPolicy, isLoading, isError } = useQuery({
    queryKey: ["password-policy"],
    queryFn: () => passwordPolicyApi.get(),
  });

  const [form, setForm] = useState<PasswordPolicyDTO>({
    name: "Default System Policy",
    minLength: 8,
    maxLength: 16,
    requireUppercase: true,
    requireLowercase: true,
    requireDigit: true,
    requireSpecialChar: true,
  });

  useEffect(() => {
    if (initialPolicy) {
      setForm({
        id: initialPolicy.id,
        name: initialPolicy.name || "Default System Policy",
        minLength: initialPolicy.minLength ?? 8,
        maxLength: initialPolicy.maxLength ?? 16,
        requireUppercase: initialPolicy.requireUppercase ?? true,
        requireLowercase: initialPolicy.requireLowercase ?? true,
        requireDigit: initialPolicy.requireDigit ?? true,
        requireSpecialChar: initialPolicy.requireSpecialChar ?? true,
      });
    }
  }, [initialPolicy]);

  const updateMutation = useMutation({
    mutationFn: (payload: PasswordPolicyDTO) => passwordPolicyApi.update(payload),
    onSuccess: (updated) => {
      queryClient.setQueryData(["password-policy"], updated);
      queryClient.invalidateQueries({ queryKey: ["password-policy-public"] });
      toast.success("Password policy updated successfully.");
    },
    onError: (err: any) => {
      validation.capture(err);
      const message = err?.response?.data?.message || "Failed to update password policy.";
      toast.error(message);
    },
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (updateMutation.isPending || !validation.check({ ...form }, passwordPolicyRules, e.currentTarget as HTMLFormElement)) return;
    if (form.minLength == null || form.minLength < 1) {
      toast.error("Minimum length must be at least 1.");
      return;
    }
    if (form.maxLength == null || form.maxLength < 1) {
      toast.error("Maximum length must be at least 1.");
      return;
    }
    if (form.minLength > form.maxLength) {
      toast.error("Minimum length cannot exceed maximum length.");
      return;
    }

    updateMutation.mutate(form);
  };

  const handleResetDefaults = () => {
    setForm({
      id: form.id,
      name: "Default System Policy",
      minLength: 8,
      maxLength: 16,
      requireUppercase: true,
      requireLowercase: true,
      requireDigit: true,
      requireSpecialChar: true,
    });
    toast.info("Form values reset to recommended standards (8-16 chars).");
  };

  if (isLoading) {
    return (
      <Card>
        <CardContent className="py-12 text-center text-muted-foreground">
          Loading password policy configuration...
        </CardContent>
      </Card>
    );
  }

  if (isError) {
    return (
      <Card className="border-destructive/40 bg-destructive/10">
        <CardContent className="py-6 text-destructive">
          Failed to load current password policy. Please verify backend connection.
        </CardContent>
      </Card>
    );
  }

  return (
    <FormFrame onSubmit={handleSubmit}><FormBody><FormValidationSummary errors={validation.errors} />
      <Card>
        <CardHeader>
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-primary/10 text-primary">
              <ShieldCheck className="h-5 w-5" />
            </div>
            <div>
              <CardTitle>Password Policy</CardTitle>
              <CardDescription>
                Configure system-wide password length and complexity rules. These settings take effect immediately for all user registrations, invitations, and password resets.
              </CardDescription>
            </div>
          </div>
        </CardHeader>

        <CardContent className="space-y-6">
          {/* Policy Name */}
          <div className="space-y-2">
            <Label htmlFor="policyName">Policy Name</Label>
            <Input name="name" aria-invalid={!!validation.errors["name"]?.length} aria-describedby={validation.errors["name"]?.length ? "name-error" : undefined} maxLength={passwordPolicyRules["name"]?.maxLength} min={passwordPolicyRules["name"]?.min} max={passwordPolicyRules["name"]?.max}
              id="policyName"
              value={form.name}
              onChange={(e) => { setForm((prev) => ({ ...prev, name: e.target.value })); validation.clear("name"); }}
              placeholder="e.g. Standard System Policy"
              required
            /><FieldError id="name-error" errors={validation.errors["name"]} />
          </div>

          {/* Length Constraints */}
          <div className="space-y-3">
            <h3 className="text-sm font-medium text-foreground">Length Requirements</h3>
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-2">
                <Label htmlFor="minLength">Minimum Length</Label>
                <Input
                  id="minLength"
                  type="number"
                  min={1}
                  max={128}
                  value={form.minLength ?? ""}
                  onChange={(e) =>
                    setForm((prev) => ({
                      ...prev,
                      minLength: e.target.value ? parseInt(e.target.value, 10) : 8,
                    }))
                  }
                  required
                />
                <p className="text-xs text-muted-foreground">Recommended: at least 8 characters.</p>
              </div>

              <div className="space-y-2">
                <Label htmlFor="maxLength">Maximum Length</Label>
                <Input
                  id="maxLength"
                  type="number"
                  min={1}
                  max={256}
                  value={form.maxLength ?? ""}
                  onChange={(e) =>
                    setForm((prev) => ({
                      ...prev,
                      maxLength: e.target.value ? parseInt(e.target.value, 10) : 16,
                    }))
                  }
                  required
                />
                <p className="text-xs text-muted-foreground">Default: 16 characters.</p>
              </div>
            </div>
          </div>

          {/* Complexity Settings */}
          <div className="space-y-3 pt-2">
            <h3 className="text-sm font-medium text-foreground">Character Requirements</h3>
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="flex items-center justify-between rounded-lg border p-4">
                <div className="space-y-0.5">
                  <Label htmlFor="reqUpper" className="text-sm font-medium">Require Uppercase</Label>
                  <p className="text-xs text-muted-foreground">At least one uppercase letter (A-Z)</p>
                </div>
                <Switch
                  id="reqUpper"
                  checked={form.requireUppercase}
                  onCheckedChange={(checked) => setForm((prev) => ({ ...prev, requireUppercase: checked }))}
                />
              </div>

              <div className="flex items-center justify-between rounded-lg border p-4">
                <div className="space-y-0.5">
                  <Label htmlFor="reqLower" className="text-sm font-medium">Require Lowercase</Label>
                  <p className="text-xs text-muted-foreground">At least one lowercase letter (a-z)</p>
                </div>
                <Switch
                  id="reqLower"
                  checked={form.requireLowercase}
                  onCheckedChange={(checked) => setForm((prev) => ({ ...prev, requireLowercase: checked }))}
                />
              </div>

              <div className="flex items-center justify-between rounded-lg border p-4">
                <div className="space-y-0.5">
                  <Label htmlFor="reqDigit" className="text-sm font-medium">Require Digit</Label>
                  <p className="text-xs text-muted-foreground">At least one number (0-9)</p>
                </div>
                <Switch
                  id="reqDigit"
                  checked={form.requireDigit}
                  onCheckedChange={(checked) => setForm((prev) => ({ ...prev, requireDigit: checked }))}
                />
              </div>

              <div className="flex items-center justify-between rounded-lg border p-4">
                <div className="space-y-0.5">
                  <Label htmlFor="reqSpecial" className="text-sm font-medium">Require Special Character</Label>
                  <p className="text-xs text-muted-foreground">At least one symbol (!@#$%^&*...)</p>
                </div>
                <Switch
                  id="reqSpecial"
                  checked={form.requireSpecialChar}
                  onCheckedChange={(checked) => setForm((prev) => ({ ...prev, requireSpecialChar: checked }))}
                />
              </div>
            </div>
          </div>

          {/* Rule Summary Checklist */}
          <div className="rounded-lg bg-muted/40 p-4 border border-dashed space-y-2">
            <div className="flex items-center gap-2 text-xs font-semibold text-foreground">
              <Info className="h-4 w-4 text-primary" />
              <span>Current Rule Summary Checklist for End-Users</span>
            </div>
            <ul className="text-xs text-muted-foreground space-y-1 pl-6 list-disc">
              <li>Between {form.minLength ?? 8} and {form.maxLength ?? 16} characters</li>
              {form.requireUppercase && <li>At least 1 uppercase letter (A-Z)</li>}
              {form.requireLowercase && <li>At least 1 lowercase letter (a-z)</li>}
              {form.requireDigit && <li>At least 1 number (0-9)</li>}
              {form.requireSpecialChar && <li>At least 1 special character (!@#$%^&*...)</li>}
            </ul>
          </div>
        </CardContent>

      </Card>
    </FormBody><FormActions>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={handleResetDefaults}
            className="gap-1.5"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            Reset to Defaults
          </Button>

          <Button
            type="submit"
            disabled={updateMutation.isPending}
            className="gap-2"
          >
            <CheckCircle2 className="h-4 w-4" />
            {updateMutation.isPending ? "Saving..." : "Save Policy"}
          </Button>
        </FormActions></FormFrame>
  );
}
