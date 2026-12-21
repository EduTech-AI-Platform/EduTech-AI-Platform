import { PolicyCrossCopy } from "../../components/PolicyCrossCopy";
import { usePolicyRuleCatalog } from "../../hooks/usePolicyRuleCatalog";
import { availablePolicyRules, policyContexts } from "../../utils/policy-context.utils";
import { policyToastOptions } from "../../utils/exam-policy.utils";
import { type FormEvent, useState } from "react";
import { Navigate, useNavigate, useParams, useSearchParams } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowLeft, Save } from "lucide-react";
import { toast } from "sonner";
import { MainLayout } from "@/shared/components/layout/MainLayout";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/shared/components/ui/card";
import { Button } from "@/shared/components/ui/button";
import { Badge } from "@/shared/components/ui/badge";
import { Input } from "@/shared/components/ui/input";
import { Label } from "@/shared/components/ui/label";
import { Textarea } from "@/shared/components/ui/textarea";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from "@/shared/components/ui/dialog";
import { usePermissions } from "@/shared/hooks/usePermissions";
import { examPolicyApi } from "../../api/exam-policy.api";
import { PolicyRulesEditor } from "../../components/PolicyRulesEditor";
import { PolicyMatchDialog } from "../../components/PolicyMatchDialog";
import { PolicyCreationDialog } from "../../components/PolicyCreationDialog";
import { PolicyConfigurationSummary, PolicyStateBadge } from "../../components/PolicyConfigurationSummary";
import type { ExamPolicy, PolicyCreateRequest, PolicyScope, PolicyTargetType } from "../../types/exam-policy";
import { configurablePolicyRules, policyRuleLabels, policyDescriptionError, policyNameError, validatePolicyRules } from "../../utils/exam-policy.utils";
import { useAssessmentDepartments } from "../../hooks/useAssessmentDepartments";
import { useDepartmentNames } from "../../hooks/useDepartmentNames";
import { usePolicyUnsavedChanges } from "../../hooks/usePolicyUnsavedChanges";
import { getAssessmentErrorMessage } from "../../utils/assessment.utils";

export default function ExamPolicyEditorPage({ targetType = "QUIZ" }: { targetType?: PolicyTargetType }) {
  const { basePath, title } = policyContexts[targetType];
  const { id } = useParams();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const summary = searchParams.get("view") === "summary";
  const query = useQuery({ queryKey: ["exam-policies", "detail", id], queryFn: () => examPolicyApi.getById(id!), enabled: !!id, refetchOnWindowFocus: false });
  if (query.data && (query.data.targetType ?? "QUIZ") !== targetType)
    return <Navigate replace to={policyContexts[query.data.targetType].basePath + "/" + id + (summary ? "?view=summary" : "")} />;
  return <MainLayout pathName={{ [basePath.slice(1)]: title, create: "Create" }}><div className="w-full min-w-0 space-y-5 pb-6 text-sm">
    <Button variant="outline" size="sm" onClick={() => navigate(basePath)}><ArrowLeft className="h-4 w-4" /> Back</Button>

    {id && query.isLoading ? <p className="text-sm text-muted-foreground">Loading policy...</p> : id && (query.isError || !query.data || query.data.status === "ARCHIVED") ? <Card><CardContent className="space-y-3 p-6" role="alert"><p className="text-destructive">{getAssessmentErrorMessage(query.error, "Active policy not found.")}</p><Button variant="outline" onClick={() => query.refetch()}>Retry</Button></CardContent></Card>
      : summary && query.data ? <PolicyDetails policy={query.data} onEdit={() => navigate(`${basePath}/${id}`)} />
      : <PolicyEditor key={id ?? targetType} initial={query.data} targetType={targetType} />}
  </div></MainLayout>;
}

function PolicyDetails({ policy, onEdit }: { policy: ExamPolicy; onEdit: () => void }) {
  const { hasPermission } = usePermissions();
  const { departmentName } = useDepartmentNames();
  return <div className="space-y-5">
    <div className="flex flex-wrap items-center justify-between gap-3"><h1 className="text-2xl font-semibold">{policy.name}</h1><Badge variant="outline" className={policy.status === "ACTIVE" ? "border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-800 dark:bg-emerald-950 dark:text-emerald-300" : undefined}>{policy.status}</Badge></div>
    <Card><CardHeader><CardTitle className="text-base font-semibold">Selected policy details</CardTitle><CardDescription>These are the saved details. Select Edit policy to make changes.</CardDescription></CardHeader><CardContent>
      <dl className="grid gap-4 sm:grid-cols-2"><div className="sm:col-span-2"><dt className="text-sm text-muted-foreground">Description</dt><dd className="mt-2 max-h-32 overflow-y-auto whitespace-pre-wrap break-words rounded-md border p-3">{policy.description || "No description"}</dd></div><div><dt className="text-sm text-muted-foreground">Department</dt><dd>{departmentName(policy.departmentId)}</dd></div><div><dt className="text-sm text-muted-foreground">Scope</dt><dd>{policy.ownerScope === "ORGANIZATION" ? "Organization" : "Personal"}</dd></div></dl>
    </CardContent></Card>
    {policy.configuration && <Card><CardHeader><CardTitle className="text-base font-semibold">Saved configuration</CardTitle></CardHeader><CardContent><PolicyConfigurationSummary version={policy.configuration} /></CardContent></Card>}
    {hasPermission("ASSESSMENT_CREATE") && <PolicyCrossCopy policy={policy} />}
    {hasPermission("ASSESSMENT_UPDATE") && <Button variant="outline" onClick={onEdit}>Edit policy</Button>}
  </div>;
}

type SaveIntent = { kind: "metadata" | "rules" | "create"; request: PolicyCreateRequest; stage?: "identity" };

function PolicyEditor({ initial, targetType }: { initial?: ExamPolicy; targetType: PolicyTargetType }) {
  const { basePath } = policyContexts[targetType];
  const catalog = usePolicyRuleCatalog();
  const availableTypes = catalog.data ? availablePolicyRules(catalog.data, targetType) : [];
  const navigate = useNavigate();
  const client = useQueryClient();
  const { hasPermission } = usePermissions();
  const departmentPermission = initial ? "ASSESSMENT_UPDATE" : "ASSESSMENT_CREATE";
  const { tenantOptions, isAccessLoading, isAccessError, refetchAccess, departmentsQuery, canSaveInformation }
    = useAssessmentDepartments(departmentPermission);
  const [current, setCurrent] = useState(initial);
  const { departmentName } = useDepartmentNames(!!current);
  const [name, setName] = useState(initial?.name ?? "");
  const [description, setDescription] = useState(initial?.description ?? "");
  const [tenant, setTenant] = useState(initial ? String(initial.departmentId) : "");
  const [scope, setScope] = useState<PolicyScope>(initial?.ownerScope ?? "ORGANIZATION");
  const [rules, setRules] = useState(initial?.configuration?.rules ?? []);
  const [statusAction, setStatusAction] = useState<"archive" | "restore" | null>(null);
  const [error, setError] = useState("");
  const [matches, setMatches] = useState<ExamPolicy[]>([]);
  const [pendingSave, setPendingSave] = useState<SaveIntent | null>(null);
  const [creation, setCreation] = useState<SaveIntent | null>(null);
  const [creationError, setCreationError] = useState("");
  const [touched, setTouched] = useState({ name: false, tenant: false });
  const nameError = touched.name ? policyNameError(name) : undefined;
  const descriptionError = policyDescriptionError(description);
  const nameMessage = nameError || (name.length === 255 ? "Policy name must not exceed 255 characters." : undefined);
  const descriptionMessage = descriptionError || (description.length === 500 ? "Description must not exceed 500 characters." : undefined);
  const tenantAvailable = tenantOptions.some((department) => department.id === Number(tenant));
  const departmentsLoading = isAccessLoading || (canSaveInformation && departmentsQuery.isLoading);
  const tenantError = touched.tenant && !current && !tenantAvailable ? "Select a department available to your role." : undefined;
  const metadataInvalid = !!policyNameError(name) || !!descriptionError
    || (!current && (departmentsLoading || isAccessError || departmentsQuery.isError || !tenantAvailable));
  const newUnavailableRules = !current && catalog.data ? configurablePolicyRules(rules).filter((rule) => !availableTypes.includes(rule.type)) : [];
  const rulesInvalid = !!validatePolicyRules(rules) || newUnavailableRules.length > 0;
  const dirty = name !== (current?.name ?? "") || description !== (current?.description ?? "")
    || tenant !== (current ? String(current.departmentId) : "") || scope !== (current?.ownerScope ?? "ORGANIZATION")
    || JSON.stringify(rules) !== JSON.stringify(current?.configuration?.rules ?? []);
  usePolicyUnsavedChanges(dirty);
  const allowed = hasPermission(initial ? "ASSESSMENT_UPDATE" : "ASSESSMENT_CREATE");
  const statusMutation = useMutation({ mutationFn: (action: "archive" | "restore") => examPolicyApi.changeStatus(current!.id, action, current!.version),
    onSuccess: (saved) => {
      setCurrent(saved); setStatusAction(null); setError("");
      client.setQueryData(["exam-policies", "detail", saved.id], saved);
      void client.invalidateQueries({ queryKey: ["exam-policies", "list"] });
      void client.invalidateQueries({ queryKey: ["assessment-policy"] });
      toast.success(saved.status === "ARCHIVED" ? "Policy archived." : "Policy restored.", policyToastOptions);
      if (saved.status === "ARCHIVED") navigate(basePath, { replace: true });
    }, onError: (failure) => { setStatusAction(null); setError(getAssessmentErrorMessage(failure, "Unable to change policy status.")); } });
  const saveMutation = useMutation({
    mutationFn: async ({ kind, request }: SaveIntent) => {
      if (!current || kind === "create") return examPolicyApi.create(request);
      if (kind === "metadata") return { ...await examPolicyApi.update(current.id, { name: request.name, description: request.description, expectedVersion: current.version }), configuration: current.configuration };
      return examPolicyApi.updateRules(current.configuration!.id, current.configuration!.version, request.rules,
        { name: request.name, description: request.description, ownerScope: request.ownerScope, allowDuplicate: request.allowDuplicate });
    },
    onSuccess: (saved) => {
      const created = !current || saved.id !== current.id;
      setCurrent(saved); setError(""); setMatches([]); setPendingSave(null); setCreation(null);
      setName(saved.name); setDescription(saved.description ?? "");
      setRules(saved.configuration?.rules ?? []);
      client.setQueryData(["exam-policies", "detail", saved.id], saved);
      void client.invalidateQueries({ queryKey: ["exam-policies", "list"] });
      if (created) navigate(`${basePath}/${saved.id}?view=summary`, { replace: true });
      toast.success(created ? `Created policy “${saved.name}” successfully.` : "Policy changes saved.", policyToastOptions);
    },
    onError: (failure) => {
      const message = getAssessmentErrorMessage(failure, "Unable to save the policy. Reload if the saved data has changed.");
      if (creation) setCreationError(message);
      else { setMatches([]); setPendingSave(null); setError(message); }
      void catalog.refetch();
    },
  });
  const checkMutation = useMutation({
    mutationFn: async (intent: SaveIntent) => {
      const found = await examPolicyApi.findMatches({ targetType, departmentId: intent.request.departmentId, ownerScope: intent.request.ownerScope,
        rules: configurablePolicyRules(intent.request.rules), excludedPolicyId: current?.configuration?.state === "DRAFT" && intent.kind === "rules" ? current.id : undefined });
      return { intent, found };
    },
    onSuccess: ({ intent, found }) => {
      if (found.length && !intent.request.allowDuplicate) { setCreation(null); setPendingSave(intent); setMatches(found); }
      else if (intent.kind === "rules" && current?.configuration?.state === "SEALED" && intent.stage !== "identity") {
        setCreationError(""); setCreation(intent);
      } else saveMutation.mutate(intent);
    },
    onError: (failure) => {
      const message = getAssessmentErrorMessage(failure, "Unable to check for matching configurations.");
      if (creation) setCreationError(message); else setError(message);
    },
  });
  const reloadMutation = useMutation({ mutationFn: () => examPolicyApi.getById(current!.id), onSuccess: (fresh) => {
    setCurrent(fresh); setName(fresh.name); setDescription(fresh.description ?? ""); setRules(fresh.configuration?.rules ?? []); setError("");
  }, onError: (failure) => setError(getAssessmentErrorMessage(failure, "Unable to reload the policy.")) });
  const save = (event: FormEvent, kind: "metadata" | "rules") => {
    event.preventDefault(); setError("");
    if (!catalog.isSuccess || !allowed || saveMutation.isPending || statusMutation.isPending || checkMutation.isPending) return;
    if (current) {
      const unchanged = kind === "metadata"
        ? name.trim() === current.name && description.trim() === (current.description ?? "")
        : JSON.stringify(rules) === JSON.stringify(current.configuration?.rules ?? []);
      if (unchanged) { setError("No changes to save. This policy has already been saved."); return; }
    }
    setTouched({ name: true, tenant: true });
    if ((!current || kind === "metadata") && metadataInvalid) return;
    if (!current && !tenantAvailable) { setError("Select a department available to your role."); return; }
    if (!current || kind === "rules") { const invalid = validatePolicyRules(rules); if (invalid) { setError(invalid); return; } }
    const submittedRules = configurablePolicyRules(rules);
    if (kind === "rules" && current?.configuration?.state === "SEALED") {
      const removed = submittedRules.filter((rule) => !availableTypes.includes(rule.type));
      if (removed.length) {
        setError("This copy contains hidden rules. Use Copy to create a separate Policy and explicitly confirm their removal.");
        return;
      }
    }
    const request: PolicyCreateRequest = { targetType, departmentId: Number(tenant), name: kind === "rules" && current?.configuration?.state === "SEALED" ? "" : name.trim(),
      description: description.trim(), ownerScope: scope, rules: submittedRules };
    if (current && kind === "metadata") saveMutation.mutate({ kind, request });
    else checkMutation.mutate({ kind, request });
  };
  return <div className="space-y-5">
    <div className="flex flex-wrap items-center justify-between gap-3"><h1 className="text-2xl font-semibold tracking-tight">{current ? current.name : targetType === "QUIZ" ? "Create assessment policy" : "Create interview policy"}</h1>
      {current && <Badge variant="outline" className={current.status === "ACTIVE" ? "border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-800 dark:bg-emerald-950 dark:text-emerald-300" : undefined}>{current.status}</Badge>}</div>
    {!catalog.isSuccess && <div role={catalog.isError ? "alert" : "status"} className="flex items-center gap-3 rounded-md border p-4">
      {catalog.isError ? "Unable to load the rule catalog. Changes are disabled." : "Loading rule catalog..."}
      {catalog.isError && <Button variant="outline" onClick={() => catalog.refetch()}>Retry rule catalog</Button>}
    </div>}
    {newUnavailableRules.length > 0 && <div role="alert" className="flex flex-col gap-2">
      <p>The catalog changed. These unsaved rules are no longer available: {newUnavailableRules.map((rule) => policyRuleLabels[rule.type]).join(", ")}.</p>
      <Button type="button" variant="outline" onClick={() => setRules(rules.filter((rule) => availableTypes.includes(rule.type as typeof availableTypes[number])))}>Remove unavailable rules from this unsaved policy</Button>
    </div>}
    {error && <div role="alert" className="space-y-3 rounded-lg border border-destructive/40 p-4"><p className="text-sm text-destructive">{error}</p>
      {current && <Button variant="outline" disabled={reloadMutation.isPending || statusMutation.isPending || saveMutation.isPending} onClick={() => reloadMutation.mutate()}>Reload and discard unsaved changes</Button>}</div>}
    {current && hasPermission("ASSESSMENT_UPDATE") && <div className="flex flex-wrap items-center gap-3"><Button variant={current.status === "ACTIVE" ? "destructive" : "outline"} disabled={saveMutation.isPending || statusMutation.isPending || reloadMutation.isPending} onClick={() => setStatusAction(current.status === "ACTIVE" ? "archive" : "restore")}>{current.status === "ACTIVE" ? "Archive policy" : "Restore policy"}</Button><p className="text-xs text-muted-foreground">Archived policies cannot be assigned to new assessments. Existing links retain their configuration.</p></div>}
    <form onSubmit={(event) => save(event, "metadata")} noValidate className="space-y-5">
      <Card><CardHeader><CardTitle className="text-base font-semibold">Policy details</CardTitle><CardDescription>{current ? "Update the policy name and description." : "Create the policy details and configuration together."}</CardDescription></CardHeader>
        <CardContent><fieldset disabled={!catalog.isSuccess || !allowed || current?.status === "ARCHIVED" || saveMutation.isPending || statusMutation.isPending || checkMutation.isPending} className="grid gap-5 sm:grid-cols-2">
          <div className="grid gap-2 sm:col-span-2"><Label className="font-normal" htmlFor="policy-name">Policy name</Label><Input id="policy-name" required maxLength={255} value={name} aria-invalid={!!nameError} aria-describedby={nameMessage ? "policy-name-error" : undefined} onChange={(event) => { setTouched((value) => ({ ...value, name: true })); setName(event.target.value.slice(0, 255)); }} />{nameMessage && <p id="policy-name-error" role={nameError ? "alert" : "status"} className="text-sm text-destructive">{nameMessage}</p>}<p className="text-sm text-muted-foreground">{name.length}/255 characters</p></div>
          <div className="grid gap-2 sm:col-span-2"><Label className="font-normal" htmlFor="policy-description">Description</Label><Textarea id="policy-description" maxLength={500} className="field-sizing-fixed h-24 max-h-40 resize-y overflow-y-auto text-sm" rows={3} value={description} aria-invalid={!!descriptionError} aria-describedby={descriptionMessage ? "policy-description-error" : undefined} onChange={(event) => setDescription(event.target.value.slice(0, 500))} />{descriptionMessage && <p id="policy-description-error" role={descriptionError ? "alert" : "status"} className="text-sm text-destructive">{descriptionMessage}</p>}<p className="text-sm text-muted-foreground">{description.length}/500 characters</p></div>
          <div className="grid gap-2"><Label className="font-normal" htmlFor="policy-tenant">Department</Label>
            <select id="policy-tenant" required disabled={!!current || departmentsLoading || isAccessError || !canSaveInformation || departmentsQuery.isError} value={tenant} aria-invalid={!!tenantError} aria-describedby={tenantError ? "policy-tenant-error" : undefined} className="h-9 rounded-md border border-input bg-background px-3 text-sm" onChange={(event) => { setTouched((value) => ({ ...value, tenant: true })); setTenant(event.target.value); }}>
              <option value="">Select a department</option>
              {current && !tenantAvailable && <option value={tenant}>{departmentName(Number(tenant))}</option>}
              {tenantOptions.map((department) => <option key={department.id} value={department.id}>{department.name}</option>)}
            </select>
            {departmentsLoading && <p className="text-xs text-muted-foreground">Loading departments...</p>}
            {(departmentsQuery.isError || isAccessError) && <div className="flex items-center gap-2 text-xs text-destructive">Unable to load departments.<Button type="button" variant="outline" size="sm" onClick={() => { if (isAccessError) void refetchAccess(); else void departmentsQuery.refetch(); }}>Retry</Button></div>}
            {canSaveInformation && !departmentsLoading && !isAccessError && departmentsQuery.isSuccess && tenantOptions.length === 0 && <p className="text-xs text-destructive">No active department is available for {departmentPermission}.</p>}
            {!isAccessLoading && !isAccessError && !canSaveInformation && <p className="text-xs text-destructive">Missing permission: {departmentPermission}</p>}
            {tenantError && <p id="policy-tenant-error" role="alert" className="text-sm text-destructive">{tenantError}</p>}
          </div>
          <div className="grid gap-2"><Label className="font-normal" htmlFor="policy-scope">Scope</Label><select id="policy-scope" disabled={!!current} className="h-9 rounded-md border border-input bg-background px-3 text-sm" value={scope} onChange={(event) => setScope(event.target.value as PolicyScope)}><option value="ORGANIZATION">Organization</option><option value="PERSONAL">Personal</option></select></div>
        </fieldset></CardContent>
      </Card>
      {!current && <PolicyRulesEditor targetType={targetType} allowedRuleTypes={availableTypes} value={rules} onChange={setRules} disabled={!catalog.isSuccess || !allowed || saveMutation.isPending || statusMutation.isPending || checkMutation.isPending} />}
      {allowed && current?.status !== "ARCHIVED" && <div className="sticky bottom-0 z-20 -mx-6 flex justify-end border-t bg-background/95 px-6 py-3 shadow-[0_-8px_18px_-16px_rgba(0,0,0,0.8)] backdrop-blur"><Button disabled={!catalog.isSuccess || saveMutation.isPending || statusMutation.isPending || checkMutation.isPending || metadataInvalid || (!current && rulesInvalid)} type="submit"><Save className="h-4 w-4" /> {checkMutation.isPending ? "Checking..." : saveMutation.isPending ? "Saving..." : current ? "Save details" : "Create policy and configuration"}</Button></div>}
    </form>
    {current?.configuration && <form onSubmit={(event) => save(event, "rules")} noValidate className="space-y-4">
      <div className="flex flex-wrap items-center gap-2"><h2 className="font-semibold">Configuration revision {current.configuration.revisionNumber}</h2><PolicyStateBadge state={current.configuration.state} /></div>
      {current.configuration.state === "SEALED" && <p className="text-sm text-muted-foreground">The assigned configuration stays unchanged. Edit the rules and save to find matching policies. Creating a separate policy will require a new name.</p>}
      {current.status === "ARCHIVED" && <p className="text-sm text-muted-foreground">This policy is archived. Its configuration is read-only.</p>}
      <PolicyRulesEditor targetType={targetType} allowedRuleTypes={availableTypes} value={rules} onChange={setRules} disabled={!catalog.isSuccess || !allowed || current.status === "ARCHIVED" || saveMutation.isPending || statusMutation.isPending} />
      {allowed && current.status === "ACTIVE" && <div className="sticky bottom-0 z-20 -mx-6 flex justify-end border-t bg-background/95 px-6 py-3 shadow-[0_-8px_18px_-16px_rgba(0,0,0,0.8)] backdrop-blur"><Button type="submit" disabled={!catalog.isSuccess || saveMutation.isPending || statusMutation.isPending || checkMutation.isPending || rulesInvalid}><Save className="h-4 w-4" />{saveMutation.isPending || checkMutation.isPending ? "Processing..." : "Save rules"}</Button></div>}
    </form>}
    {current && hasPermission("ASSESSMENT_CREATE") && <PolicyCrossCopy policy={current} />}
    {current && !current.configuration && <p className="text-sm text-muted-foreground">This policy has no configuration. New policies include an initial configuration.</p>}
    <PolicyMatchDialog matches={matches} pending={saveMutation.isPending} onCancel={() => { setMatches([]); setPendingSave(null); }}
      onReuse={(matched) => {
        setMatches([]); setPendingSave(null); setError("");
        client.setQueryData(["exam-policies", "detail", matched.id], matched);
        navigate(`${basePath}/${matched.id}?view=summary`);
        toast.success(`Selected policy “${matched.name}” from existing policies. No new policy was created.`, policyToastOptions);
      }}
      onCreate={() => {
        if (!pendingSave) return;
        setMatches([]); setCreationError("");
        setCreation({ ...pendingSave, kind: current?.configuration?.state === "SEALED" && pendingSave.kind === "rules" ? "rules" : "create",
          request: { ...pendingSave.request, allowDuplicate: true } });
      }} />
    {creation && <PolicyCreationDialog request={creation.request} pending={saveMutation.isPending || checkMutation.isPending} error={creationError}
      onCancel={() => { setCreation(null); setCreationError(""); }}
      onSubmit={(request) => {
        setCreationError("");
        checkMutation.mutate({ ...creation, stage: "identity", request: { ...request,
          allowDuplicate: creation.request.allowDuplicate && request.ownerScope === creation.request.ownerScope } });
      }} />}
    <Dialog open={statusAction !== null} onOpenChange={(open) => { if (!open && !statusMutation.isPending) setStatusAction(null); }}><DialogContent><DialogHeader><DialogTitle>{statusAction === "archive" ? "Archive policy?" : "Restore policy?"}</DialogTitle><DialogDescription>{statusAction === "archive" ? "This policy will be unavailable for new assignments. Existing assessments retain their configuration." : "This policy will become active and available for assignment again."}</DialogDescription></DialogHeader><DialogFooter><Button variant="outline" disabled={statusMutation.isPending} onClick={() => setStatusAction(null)}>Cancel</Button><Button variant={statusAction === "archive" ? "destructive" : "default"} disabled={statusMutation.isPending} onClick={() => statusAction && statusMutation.mutate(statusAction)}>{statusMutation.isPending ? "Saving..." : "Confirm"}</Button></DialogFooter></DialogContent></Dialog>
  </div>;
}
