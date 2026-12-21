import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Bot, ShieldAlert } from "lucide-react";
import { copilotApi } from "@/shared/components/copilot/copilot.api";
import type { CopilotEffectivePolicy, CopilotPolicyAdminResponse, CopilotPolicyUpdateRequest } from "@/shared/components/copilot/copilot.types";
import { Alert, AlertDescription } from "@/shared/components/ui/alert";
import { Badge } from "@/shared/components/ui/badge";
import { Button } from "@/shared/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/shared/components/ui/card";
import { Separator } from "@/shared/components/ui/separator";
import { Switch } from "@/shared/components/ui/switch";

const actionLabels: Record<string, string> = {
  CREATE_USER: "Create User",
  CREATE_SKILL: "Create Skill",
  CREATE_USER_LEVEL: "Create User Level",
  CREATE_SKILL_CATEGORY: "Create Skill Category",
  CREATE_LOCATION: "Create Location",
  CREATE_DEPARTMENT: "Create Department",
  SEARCH_USERS: "Search Users",
  NAVIGATE: "Navigate Pages",
};

function actionLabel(id: string) {
  return actionLabels[id] ?? id.toLowerCase().split(/[_\s-]+/)
    .map(word => word.charAt(0).toUpperCase() + word.slice(1)).join(" ");
}

function toRequest(policy: CopilotPolicyUpdateRequest): CopilotPolicyUpdateRequest {
  return {
    enabled: policy.enabled,
    voiceEnabled: policy.voiceEnabled,
    directCreateEnabled: policy.directCreateEnabled,
    batchCreateEnabled: policy.batchCreateEnabled,
    disabledDomains: [...policy.disabledDomains],
    disabledActions: [...policy.disabledActions],
    disabledQueries: [...policy.disabledQueries],
    version: policy.version,
  };
}

function samePolicy(a: CopilotPolicyUpdateRequest, b: CopilotPolicyUpdateRequest) {
  const sorted = (values: string[]) => [...values].sort().join("\u0000");
  return a.enabled === b.enabled && a.voiceEnabled === b.voiceEnabled
    && a.directCreateEnabled === b.directCreateEnabled && a.batchCreateEnabled === b.batchCreateEnabled
    && sorted(a.disabledDomains) === sorted(b.disabledDomains)
    && sorted(a.disabledActions) === sorted(b.disabledActions)
    && sorted(a.disabledQueries) === sorted(b.disabledQueries);
}

function setDisabled(values: string[], id: string, enabled: boolean) {
  return enabled ? values.filter(value => value !== id) : [...new Set([...values, id])];
}

const capabilities = [
  ["enabled", "Enable AI Copilot"],
  ["voiceEnabled", "Voice Input"],
  ["directCreateEnabled", "Direct Execution"],
  ["batchCreateEnabled", "Batch Creation"],
] as const;

const closedPolicy: CopilotEffectivePolicy = {
  enabled: false, voiceEnabled: false, directCreateEnabled: false, batchCreateEnabled: false,
  allowedActionIds: [], queries: [],
};

function isConflict(error: unknown) {
  if (!error || typeof error !== "object" || !("response" in error)) return false;
  const response = error.response;
  return !!response && typeof response === "object" && "status" in response && response.status === 409;
}

function PolicyEditor({ data, canUpdate, reloadLatest }: {
  data: CopilotPolicyAdminResponse;
  canUpdate: boolean;
  reloadLatest: () => Promise<boolean>;
}) {
  const client = useQueryClient();
  const [draft, setDraft] = useState<CopilotPolicyUpdateRequest | null>(null);
  const [saveError, setSaveError] = useState<"failed" | "conflict" | null>(null);
  const [reloading, setReloading] = useState(false);
  const form = draft ?? toRequest(data.policy);
  const dirty = !samePolicy(form, data.policy);
  const save = useMutation({
    mutationFn: (payload: CopilotPolicyUpdateRequest) => copilotApi.updateAdminPolicy(payload),
    onSuccess: async updated => {
      // An older in-flight response must not restore permissions after the save.
      await client.cancelQueries({ queryKey: ["copilot-effective-policy"] });
      client.setQueriesData<CopilotEffectivePolicy>({ queryKey: ["copilot-effective-policy"] }, () => closedPolicy);
      client.setQueryData<CopilotPolicyAdminResponse>(["copilot-policy"], previous =>
        previous ? { ...previous, policy: updated } : previous);
      setDraft(null);
      setSaveError(null);
      void client.invalidateQueries({ queryKey: ["copilot-policy"] });
      void client.invalidateQueries({ queryKey: ["copilot-effective-policy"] });
      void client.invalidateQueries({ queryKey: ["copilot-queries"] });
    },
    onError: error => setSaveError(isConflict(error) ? "conflict" : "failed"),
  });
  const locked = !canUpdate || save.isPending || reloading || saveError === "conflict";
  const update = (patch: Partial<CopilotPolicyUpdateRequest>) => {
    setSaveError(null);
    setDraft(previous => ({ ...(previous ?? toRequest(data.policy)), ...patch }));
  };
  const queries = new Map<string, typeof data.catalog.queries>();
  for (const query of data.catalog.queries) {
    queries.set(query.service, [...(queries.get(query.service) ?? []), query]);
  }

  return (
    <div className="space-y-4">
      {!canUpdate && <Alert><AlertDescription>Read-only access. Global update permission is required to change this policy.</AlertDescription></Alert>}
      {!form.enabled && (
        <Alert className="border-amber-500/50 bg-amber-500/10">
          <ShieldAlert className="h-4 w-4" />
          <AlertDescription>AI Copilot is paused system-wide. Granular settings are preserved.</AlertDescription>
        </Alert>
      )}
      {saveError === "failed" && <Alert variant="destructive"><AlertDescription>Failed to save policy. Please try again.</AlertDescription></Alert>}
      {saveError === "conflict" && (
        <Alert variant="destructive">
          <AlertDescription>Policy was changed by another administrator. Reload the latest policy to discard your changes.</AlertDescription>
          <Button variant="outline" disabled={reloading} onClick={async () => {
            setReloading(true);
            const loaded = await reloadLatest();
            if (loaded) {
              setDraft(null);
              setSaveError(null);
            }
            setReloading(false);
          }}>Reload latest</Button>
        </Alert>
      )}
      <Card className="border shadow-xs">
        <CardHeader>
          <div className="flex items-center gap-2">
            <Bot className="h-5 w-5 text-primary" />
            <CardTitle>Global Capabilities</CardTitle>
          </div>
          <CardDescription>Manage AI Copilot access across the platform.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-3">
          {capabilities.map(([key, label]) => (
            <div key={key} className="flex items-center justify-between gap-3 rounded-lg border p-3">
              <span className="text-sm font-medium">{label}</span>
              <Switch aria-label={label} checked={form[key]} disabled={locked}
                onCheckedChange={checked => update({ [key]: checked })} />
            </div>
          ))}
        </CardContent>
      </Card>
      <Card className="border shadow-xs">
        <CardHeader><CardTitle>Domains and Actions</CardTitle>
          <CardDescription>Control which resources and actions Copilot can use.</CardDescription></CardHeader>
        <CardContent className="space-y-4">
          {data.catalog.domains.map(domain => {
            const enabled = !form.disabledDomains.includes(domain.domain);
            return (
              <div key={domain.domain} className="space-y-3 rounded-lg border p-4">
                <div className="flex items-center justify-between gap-3">
                  <span className="font-medium">{domain.domain}</span>
                  <Switch aria-label={domain.domain} checked={enabled} disabled={locked}
                    onCheckedChange={checked => update({ disabledDomains: setDisabled(form.disabledDomains, domain.domain, checked) })} />
                </div>
                <div className={enabled ? "space-y-3" : "space-y-3 opacity-50"}>
                  {domain.actions.map(action => (
                    <div key={action.actionId} className="space-y-2">
                      <Separator />
                      <div className="flex items-center justify-between gap-3">
                        <div className="space-y-1">
                          <p className="text-sm font-medium">{actionLabel(action.actionId)}</p>
                          <div className="flex flex-wrap gap-1">
                            <Badge variant="outline">{action.openMode}</Badge>
                            <Badge variant="secondary">{action.requiredPermission}</Badge>
                            {action.supportsBatch && <Badge variant="outline">Batch</Badge>}
                          </div>
                        </div>
                        <Switch aria-label={actionLabel(action.actionId)} checked={!form.disabledActions.includes(action.actionId)}
                          disabled={locked || !enabled}
                          onCheckedChange={checked => update({ disabledActions: setDisabled(form.disabledActions, action.actionId, checked) })} />
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            );
          })}
        </CardContent>
      </Card>
      <Card className="border shadow-xs">
        <CardHeader><CardTitle>Live Read-Only Data Query Sources</CardTitle>
          <CardDescription>Choose which live data sources Copilot can query.</CardDescription></CardHeader>
        <CardContent className="space-y-4">
          {[...queries].map(([service, items]) => (
            <fieldset key={service} className="space-y-3 rounded-lg border p-4">
              <legend className="px-1 font-medium">{service}</legend>
              {items.map(query => (
                <div key={query.id} className="flex items-center justify-between gap-3">
                  <div className="space-y-1">
                    <p className="text-sm font-medium">{query.title}</p>
                    <p className="text-xs text-muted-foreground">{query.example}</p>
                    <div className="flex flex-wrap gap-1">
                      <Badge variant="secondary">{query.permission}</Badge>
                      <Badge variant="outline">{query.scope}</Badge>
                    </div>
                  </div>
                  <Switch aria-label={query.title} checked={!form.disabledQueries.includes(query.id)} disabled={locked}
                    onCheckedChange={checked => update({ disabledQueries: setDisabled(form.disabledQueries, query.id, checked) })} />
                </div>
              ))}
            </fieldset>
          ))}
        </CardContent>
      </Card>
      <div className="space-y-3">
        {data.policy.updatedAt && <p className="text-xs text-muted-foreground">
          Last updated by {data.policy.updatedBy ?? "unknown"} at {data.policy.updatedAt}
        </p>}
        <div className="flex flex-wrap gap-2">
          <Button disabled={locked || !dirty} onClick={() => { setSaveError(null); save.mutate(toRequest(form)); }}>Save Policy</Button>
          <Button variant="outline" disabled={locked || !dirty} onClick={() => { setDraft(null); setSaveError(null); }}>Discard Changes</Button>
          <Button variant="outline" disabled={locked} onClick={() => update({
            enabled: true, voiceEnabled: true, directCreateEnabled: true, batchCreateEnabled: true,
            disabledDomains: [], disabledActions: [], disabledQueries: [],
          })}>Enable All Defaults</Button>
        </div>
      </div>
    </div>
  );
}

export function CopilotPolicySettings({ canUpdate }: { canUpdate: boolean }) {
  const { data, isLoading, isError, isFetching, refetch } = useQuery({
    queryKey: ["copilot-policy"],
    queryFn: () => copilotApi.getAdminPolicy(),
  });
  if (isLoading) return <p className="p-6 text-sm text-muted-foreground">Loading AI Copilot policy...</p>;
  if (isError) return (
    <Alert variant="destructive">
      <AlertDescription>Failed to load AI Copilot policy. Please try again.</AlertDescription>
      <Button variant="outline" disabled={isFetching} onClick={() => { void refetch(); }}>Retry</Button>
    </Alert>
  );
  if (!data) return <p className="p-6 text-sm text-muted-foreground">Loading AI Copilot policy...</p>;
  return <PolicyEditor data={data} canUpdate={canUpdate} reloadLatest={async () => (await refetch()).isSuccess} />;
}
