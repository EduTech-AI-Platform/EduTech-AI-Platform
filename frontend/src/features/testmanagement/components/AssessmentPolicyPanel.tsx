import { policyToastOptions } from "../utils/exam-policy.utils";
import { useEffect, useRef, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Link, useNavigate } from "react-router-dom";
import { toast } from "sonner";
import { Card, CardContent, CardHeader, CardTitle } from "@/shared/components/ui/card";
import { Button } from "@/shared/components/ui/button";
import { Eye, Pencil, EllipsisVertical, Archive, RefreshCw, Unlink } from "lucide-react";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/shared/components/ui/dropdown-menu";
import { Input } from "@/shared/components/ui/input";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from "@/shared/components/ui/dialog";
import { usePermissions } from "@/shared/hooks/usePermissions";
import { assessmentApi } from "../api/assessment.api";
import { examPolicyApi } from "../api/exam-policy.api";
import type { AssessmentDTO } from "../types/assessment";
import type { AssessmentPolicyLink } from "../types/exam-policy";
import { AssessmentPolicyConfigurationEditor } from "./AssessmentPolicyConfigurationEditor";
import { Badge } from "@/shared/components/ui/badge";
import { PolicyConfigurationSummary, PolicyStateBadge } from "./PolicyConfigurationSummary";
import { getAssessmentErrorMessage } from "../utils/assessment.utils";

export function AssessmentPolicyPanel({ assessment }: { assessment: AssessmentDTO }) {
  const navigate = useNavigate();
  const client = useQueryClient();
  const { hasPermission } = usePermissions();
  const [selectedId, setSelectedId] = useState("");
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(0);
  const [action, setAction] = useState<"assign" | "remove" | "archive" | null>(null);
  const [editing, setEditing] = useState(false);
  const [choosing, setChoosing] = useState(false);
  const [linkedIdentity, setLinkedIdentity] = useState<{ id: string; name: string } | null>(null);
  const summaryRef = useRef<HTMLDivElement>(null);
  const editorRef = useRef<HTMLDivElement>(null);
  const canManage = hasPermission("ASSESSMENT_UPDATE") && assessment.isActive && ["DRAFT", "PUBLISHED"].includes(assessment.status);
  const requiredQuestions = useQuery({
    queryKey: ["assessment", assessment.id, "selected-questions"],
    queryFn: () => assessmentApi.getSelectedQuestions(assessment.id),
    enabled: canManage && editing && assessment.questionSelectionMode === "POLICY_CONFIGURED",
  });
  const fixedQuestions = assessment.questionSelectionMode === "POLICY_CONFIGURED"
    && (assessment.questionCount ?? 0) > 0 && requiredQuestions.data?.length === assessment.questionCount;
  const link = useQuery({ queryKey: ["assessment-policy", assessment.id], queryFn: () => examPolicyApi.getAssessmentPolicy(assessment.id) });
  const archived = link.data?.policyStatus === "ARCHIVED";
  const linkedPolicyId = link.data?.policyVersion?.policyId;
  const linkedPolicy = useQuery({ queryKey: ["exam-policies", "detail", linkedPolicyId],
    queryFn: () => examPolicyApi.getById(linkedPolicyId!), enabled: !!linkedPolicyId && !archived, refetchOnWindowFocus: false });
  const linkedName = linkedIdentity && linkedIdentity.id === linkedPolicyId ? linkedIdentity.name : linkedPolicy.data?.name;
  const canChange = canManage && !archived && !link.isLoading && !link.isError;
  const candidates = useQuery({ queryKey: ["exam-policies", "list", "QUIZ", "picker", assessment.departmentId, search, page],
    queryFn: () => examPolicyApi.getAll({ targetType: "QUIZ", page, size: 10, search: search || undefined, departmentId: assessment.departmentId ?? undefined, sort: "name,asc" }), enabled: canChange });
  const selected = useQuery({ queryKey: ["exam-policies", "detail", selectedId], queryFn: () => examPolicyApi.getById(selectedId), enabled: !!selectedId, refetchOnWindowFocus: false });
  const version = selected.data?.configuration;
  const eligible = (selected.data?.targetType ?? "QUIZ") === "QUIZ" && !!version && selected.data?.status === "ACTIVE" && selected.data.isActive
    && String(selected.data.departmentId) === String(assessment.departmentId);
  useEffect(() => {
    if (editing && !selected.isFetching) editorRef.current?.scrollIntoView?.({ behavior: "smooth", block: "start" });
  }, [editing, selected.isFetching]);
  const onConfigurationSaved = (result: AssessmentPolicyLink, name: string, created: boolean) => {
    setEditing(false); setChoosing(false); setSelectedId("");
    if (result.policyVersion) setLinkedIdentity({ id: result.policyVersion.policyId, name });
    client.setQueryData(["assessment-policy", result.assessmentId], result);
    void client.invalidateQueries({ queryKey: ["exam-policies"] });
    void client.invalidateQueries({ queryKey: ["assessments"] });
    toast.success(created ? `Created and assigned policy “${name}”.` : `Reused policy “${name}” from existing policies.`, policyToastOptions);
    summaryRef.current?.scrollIntoView?.({ behavior: "smooth", block: "start" });
    if (result.assessmentId !== assessment.id) navigate(`/assessments/${result.assessmentId}?tab=policy`);
  };
  const mutation = useMutation({
    mutationFn: (kind: "assign" | "remove" | "archive") => kind === "archive"
      ? examPolicyApi.archiveAssessmentPolicy(assessment.id, link.data!.policyMetadataVersion!)
      : kind === "assign" ? examPolicyApi.assign(assessment.id, version!) : examPolicyApi.remove(assessment.id),
    onSuccess: (result, kind) => {
      if (kind === "assign" && result.policyVersion && selected.data) setLinkedIdentity({ id: result.policyVersion.policyId, name: selected.data.name });
      setAction(null); setSelectedId(""); setChoosing(false); setEditing(false);
      client.setQueryData(["assessment-policy", result.assessmentId], result);
      void client.invalidateQueries({ queryKey: ["assessments"] });
      void client.invalidateQueries({ queryKey: ["exam-policies"] });
      void client.invalidateQueries({ queryKey: ["assessment-policy"], predicate: (query) => query.queryKey[1] !== result.assessmentId });
      toast.success(kind === "archive" ? "Policy archived. Existing links and configurations are preserved." : result.policyVersion ? "Policy assigned to the assessment." : "Policy removed from the assessment.", policyToastOptions);
      summaryRef.current?.scrollIntoView?.({ behavior: "smooth", block: "start" });
      if (result.assessmentId !== assessment.id) navigate(`/assessments/${result.assessmentId}?tab=policy`);
    },
    onError: (error) => { setAction(null); toast.error(getAssessmentErrorMessage(error, "Unable to change the policy. Reload and try again."), policyToastOptions); },
  });
  return <div className="space-y-5 text-sm">
    <Card ref={summaryRef} className="gap-3 py-3"><CardContent className="space-y-3 px-4">
      {!link.data?.policyVersion || archived || link.isLoading || link.isError ? <h2 className="text-lg font-semibold">Assessment policy</h2> : null}
      {link.isLoading ? <p className="text-sm text-muted-foreground">Loading policy...</p> : link.isError ? <div role="alert" className="space-y-2"><p className="text-sm text-destructive">{getAssessmentErrorMessage(link.error, "Unable to load the policy assignment.")}</p><Button variant="outline" onClick={() => link.refetch()}>Retry</Button></div>
        : archived ? <p className="text-sm text-muted-foreground">The linked policy is archived and hidden. This assessment keeps its assigned configuration; this link cannot be replaced or removed.</p>
        : link.data?.policyVersion ? <>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="min-w-0 space-y-1"><div className="flex flex-wrap items-center gap-2"><h2 className="text-lg font-semibold">Assessment policy</h2><Badge variant="secondary">Revision {link.data.policyVersion.revisionNumber}</Badge><PolicyStateBadge state={link.data.policyVersion.state} /></div><div className="flex flex-wrap items-baseline gap-2"><span className="text-xs text-muted-foreground">Current policy</span><h3 className="break-words text-base font-semibold">{linkedName || (linkedPolicy.isError ? "Unable to load the policy name" : "Loading policy name...")}</h3></div></div>
            <div className="flex items-center gap-2">
              <Button variant="outline" size="icon" asChild><Link aria-label="Open policy" title="Open policy" to={`/quiz-policies/${link.data.policyVersion.policyId}?view=summary`}><Eye className="h-4 w-4" /></Link></Button>
              {canChange && <>
                <Button variant="outline" size="icon" title="Edit configuration" aria-label="Edit configuration" disabled={mutation.isPending} onClick={() => { setSelectedId(link.data!.policyVersion!.policyId); setEditing(true); setChoosing(false); }}><Pencil className="h-4 w-4" /></Button>
                <DropdownMenu><DropdownMenuTrigger asChild><Button variant="outline" size="icon" title="Policy actions" aria-label="Policy actions" disabled={mutation.isPending}><EllipsisVertical className="h-4 w-4" /></Button></DropdownMenuTrigger>
                  <DropdownMenuContent align="end">
                    <DropdownMenuItem onSelect={() => { setSelectedId(""); setChoosing(true); setEditing(false); }}><RefreshCw className="h-4 w-4" />Choose another policy</DropdownMenuItem>
                    <DropdownMenuItem onSelect={() => setAction("remove")}><Unlink className="h-4 w-4" />Remove policy</DropdownMenuItem>
                    <DropdownMenuItem variant="destructive" disabled={link.data.policyMetadataVersion == null} onSelect={() => setAction("archive")}><Archive className="h-4 w-4" />Archive linked policy</DropdownMenuItem>
                  </DropdownMenuContent>
                </DropdownMenu>
              </>}
            </div>
          </div>
          <PolicyConfigurationSummary version={link.data.policyVersion} showVersion={false} />
        </> : <p className="text-sm text-muted-foreground">No policy is assigned. Choose one below or finish without assigning a policy.</p>}
      {!archived && assessment.status === "PUBLISHED" && <p className="text-sm text-destructive"><span className="font-semibold">Note:</span> Replacing or removing the policy creates a new DRAFT assessment version. The published version stays unchanged.</p>}
      {!canChange && !archived && <p className="text-sm text-muted-foreground">Policy changes require an active DRAFT or PUBLISHED assessment and update permission.</p>}
    </CardContent></Card>
    {canChange && editing && <Card ref={editorRef}><CardHeader><CardTitle className="text-base font-semibold">Edit configuration Policy</CardTitle></CardHeader><CardContent>
      {assessment.questionSelectionMode === "POLICY_CONFIGURED" && requiredQuestions.isPending ? <p>Loading required questions...</p>
        : assessment.questionSelectionMode === "POLICY_CONFIGURED" && requiredQuestions.isError ? <p role="alert">Unable to load required questions. <Button variant="outline" onClick={() => requiredQuestions.refetch()}>Retry</Button></p>
        : selectedId && selected.isFetching ? <p>Loading configuration...</p> : selectedId && (selected.isError || !eligible) ? <p role="alert">Unable to load an active policy in the same department. <Button variant="outline" onClick={() => setEditing(false)}>Back</Button></p>
        : assessment.departmentId != null && <AssessmentPolicyConfigurationEditor key={selectedId || "new"} assessmentId={assessment.id} departmentId={assessment.departmentId} fixedQuestions={fixedQuestions} source={selectedId ? selected.data : undefined} onSaved={onConfigurationSaved} onCancel={() => setEditing(false)} />}
    </CardContent></Card>}
    {canChange && !editing && (!link.data?.policyVersion || choosing) && <Card><CardHeader><CardTitle className="text-base font-semibold">{link.data?.policyVersion ? "Replace policy" : "Choose policy"}</CardTitle></CardHeader><CardContent className="space-y-4">
      {link.data?.policyVersion && <Button variant="ghost" onClick={() => { setChoosing(false); setSelectedId(""); }}>Cancel policy selection</Button>}
      <Button disabled={assessment.departmentId == null || mutation.isPending} onClick={() => { setSelectedId(""); setEditing(true); }}>Create a new policy for this assessment</Button>
      <Input aria-label="Search policies to assign" placeholder="Search by policy name..." value={search} onChange={(event) => { setSearch(event.target.value); setPage(0); }} />
      {candidates.isLoading ? <p className="text-sm text-muted-foreground">Loading policies...</p> : candidates.isError ? <div className="space-y-2" role="alert"><p className="text-sm text-destructive">{getAssessmentErrorMessage(candidates.error, "Unable to load the policy list.")}</p><Button variant="outline" onClick={() => candidates.refetch()}>Retry</Button></div> : <>
        <div className="grid gap-3 sm:grid-cols-2">{candidates.data?.content.filter((policy) => policy.isActive && String(policy.departmentId) === String(assessment.departmentId)).map((policy) =>
          <button type="button" key={policy.id} aria-pressed={selectedId === policy.id} disabled={mutation.isPending}
            className={`rounded-lg border p-4 text-left transition-colors hover:bg-muted/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${selectedId === policy.id ? "border-primary bg-primary/5" : "border-border"}`}
            onClick={() => setSelectedId(policy.id)}><span>{policy.name}</span><p className="mt-1 max-h-24 overflow-y-auto whitespace-pre-wrap break-words text-sm text-muted-foreground">{policy.description || "No description"}</p></button>)}</div>
        {!candidates.data?.content.some((policy) => policy.isActive && String(policy.departmentId) === String(assessment.departmentId)) && <p className="text-sm text-muted-foreground">No policies in this department on this page. Search by name or try another page.</p>}
        <div className="flex flex-wrap items-center justify-between gap-2"><Button variant="link" asChild><Link className="text-blue-700 dark:text-blue-400" to="/quiz-policies">Manage policies</Link></Button><div className="flex items-center gap-2 text-sm"><Button variant="outline" size="sm" disabled={page === 0 || candidates.isFetching} onClick={() => setPage(page - 1)}>Previous</Button><span>Page {page + 1}/{Math.max(1, candidates.data?.totalPages ?? 1)}</span><Button variant="outline" size="sm" disabled={!candidates.data || page + 1 >= candidates.data.totalPages || candidates.isFetching} onClick={() => setPage(page + 1)}>Next</Button></div></div>
      </>}
      {selectedId && <div className="space-y-4 border-t pt-4">
        {selected.isFetching ? <p className="text-sm text-muted-foreground">Loading configuration...</p> : selected.isError ? <p role="alert" className="text-sm text-destructive">{getAssessmentErrorMessage(selected.error, "Unable to load the configuration.")}</p> : version ? <><h3 className="font-semibold">{selected.data?.name}</h3><PolicyConfigurationSummary version={version} /></> : <p className="text-sm text-muted-foreground">This policy has no configuration to assign.</p>}
        <div className="flex flex-wrap justify-end gap-2"><Button variant="outline" size="icon" title="Reload configuration" aria-label="Reload configuration" disabled={selected.isFetching || mutation.isPending} onClick={() => selected.refetch()}><RefreshCw className="h-4 w-4" /></Button>
          <Button variant="outline" size="icon" title="Edit configuration" aria-label="Edit configuration" disabled={!eligible || selected.isFetching || mutation.isPending} onClick={() => setEditing(true)}><Pencil className="h-4 w-4" /></Button>
          <Button disabled={!eligible || selected.isFetching || selected.isError || link.isLoading || link.isError || mutation.isPending || version?.id === link.data?.policyVersion?.id} onClick={() => setAction("assign")}>{link.data?.policyVersion ? "Replace with this policy" : "Assign policy"}</Button></div>
      </div>}
    </CardContent></Card>}
    <Dialog open={action !== null} onOpenChange={(open) => { if (!open && !mutation.isPending) setAction(null); }}><DialogContent><DialogHeader>
      <DialogTitle>{action === "archive" ? "Archive this policy?" : action === "remove" ? "Remove policy?" : "Assign the selected configuration?"}</DialogTitle><DialogDescription>
        {action === "archive" ? "This policy will be hidden and unavailable for editing or new assignments everywhere. Existing assessments retain their configuration; no new assessment version is created."
          : <>{assessment.status === "PUBLISHED" ? "This creates a new DRAFT assessment version and opens it. " : "Changes apply to the current DRAFT assessment. "}
          {action === "assign" ? "The assigned DRAFT configuration becomes SEALED." : "Only the link is removed. The policy and configuration are preserved."}</>}
      </DialogDescription></DialogHeader><DialogFooter><Button variant="outline" disabled={mutation.isPending} onClick={() => setAction(null)}>Cancel</Button><Button variant={action === "archive" ? "destructive" : "default"} disabled={mutation.isPending} onClick={() => action && mutation.mutate(action)}>{mutation.isPending ? "Saving..." : "Confirm"}</Button></DialogFooter></DialogContent></Dialog>
  </div>;
}
