import { policyContexts } from "../../utils/policy-context.utils";
import { policyToastOptions } from "../../utils/exam-policy.utils";
import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useNavigate } from "react-router-dom";
import { ArrowLeft, ChevronLeft, ChevronRight, Eye, Plus, Search, RotateCcw } from "lucide-react";
import { toast } from "sonner";
import { MainLayout } from "@/shared/components/layout/MainLayout";
import { Button } from "@/shared/components/ui/button";
import { Input } from "@/shared/components/ui/input";
import { Badge } from "@/shared/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/shared/components/ui/card";
import { Table, TableHeader, TableBody, TableRow, TableHead, TableCell } from "@/shared/components/ui/table";
import { Tabs, TabsList, TabsTrigger } from "@/shared/components/ui/tabs";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from "@/shared/components/ui/dialog";
import { usePermissions } from "@/shared/hooks/usePermissions";
import { examPolicyApi } from "../../api/exam-policy.api";
import { TestManagementTabs } from "../../components/TestManagementTabs";
import { formatAssessmentDate, getAssessmentErrorMessage } from "../../utils/assessment.utils";
import type { ExamPolicy, PolicyScope, PolicyTargetType } from "../../types/exam-policy";
import { useDepartmentNames } from "../../hooks/useDepartmentNames";

export default function ExamPolicyListPage({ targetType = "QUIZ" }: { targetType?: PolicyTargetType }) {
  const { basePath, title } = policyContexts[targetType];
  const navigate = useNavigate();
  const client = useQueryClient();
  const { hasPermission } = usePermissions();
  const [view, setView] = useState("active");
  const [restoreTarget, setRestoreTarget] = useState<ExamPolicy | null>(null);
  const [page, setPage] = useState(0);
  const [searchInput, setSearchInput] = useState("");
  const [search, setSearch] = useState("");
  const [scope, setScope] = useState<PolicyScope | "">("");
  const query = useQuery({ queryKey: ["exam-policies", "list", targetType, view, page, search, scope],
    queryFn: () => (view === "archived" ? examPolicyApi.getArchived : examPolicyApi.getAll)({ targetType, page, size: 10, search: search || undefined, ownerScope: scope || undefined, sort: "updatedAt,desc" }) });
  const { departmentName } = useDepartmentNames(!!query.data?.content.length);
  const restore = useMutation({ mutationFn: () => examPolicyApi.changeStatus(restoreTarget!.id, "restore", restoreTarget!.version),
    onSuccess: () => {
      setRestoreTarget(null);
      void client.invalidateQueries({ queryKey: ["exam-policies"] });
      void client.invalidateQueries({ queryKey: ["assessment-policy"] });
      toast.success("Policy restored.", policyToastOptions);
    }, onError: (error) => {
      setRestoreTarget(null);
      toast.error(getAssessmentErrorMessage(error, "Unable to restore the policy. Reload and try again."), policyToastOptions);
      void query.refetch();
    } });
  return <MainLayout pathName={{ [basePath.slice(1)]: title }} footer={
    <Button type="button" variant="outline" size="sm" onClick={() => navigate(targetType === "QUIZ" ? "/assessments" : "/interviews")}>
      <ArrowLeft className="h-4 w-4" />Back
    </Button>
  }>
    <div className="space-y-5 pb-6 text-sm">
      {targetType === "QUIZ" && <TestManagementTabs value="policies" />}
      <div className="flex flex-wrap items-start justify-between gap-3"><div>
        <h1 className="text-2xl font-semibold tracking-tight">{title}</h1>
        <p className="mt-1 text-sm text-muted-foreground">Manage policy configurations for {targetType === "QUIZ" ? "assessments" : "interviews"}.</p>
      </div>{hasPermission("ASSESSMENT_CREATE") && <Button onClick={() => navigate(basePath + "/create")}><Plus className="h-4 w-4" /> Create policy</Button>}</div>
      <Tabs value={view} onValueChange={(value) => { setView(value); setPage(0); }}><TabsList aria-label="Policy status"><TabsTrigger value="active" className="data-[state=active]:bg-emerald-100 data-[state=active]:text-emerald-800 dark:data-[state=active]:bg-emerald-950 dark:data-[state=active]:text-emerald-300">Active</TabsTrigger><TabsTrigger value="archived">Archived</TabsTrigger></TabsList></Tabs>
      <Card><CardHeader className="gap-4 border-b"><div><CardTitle className="text-base font-semibold">{view === "archived" ? "Archived policies" : "Policy list"}</CardTitle><CardDescription>{query.data?.totalElements ?? 0} policies{view === "archived" ? " · Read-only. Restore a policy before editing or assigning it." : ""}</CardDescription></div>
        <form className="flex flex-wrap items-center gap-3" onSubmit={(event) => { event.preventDefault(); setSearch(searchInput.trim()); setPage(0); }}>
          <Input aria-label="Search policies by name" placeholder="Search by policy name..." className="w-full sm:max-w-sm" value={searchInput} onChange={(event) => setSearchInput(event.target.value)} />
          <Button type="submit" variant="outline"><Search className="h-4 w-4" /> Search</Button>
          <select aria-label="Policy scope" className="h-9 rounded-md border border-input bg-background px-3 text-sm" value={scope} onChange={(event) => { setScope(event.target.value as PolicyScope | ""); setPage(0); }}>
            <option value="">All scopes</option><option value="PERSONAL">Personal</option><option value="ORGANIZATION">Organization</option>
          </select>
        </form>
      </CardHeader><CardContent className="p-0">
        {query.isLoading ? <p className="p-6 text-sm text-muted-foreground">Loading policy...</p> : query.isError ? <div className="space-y-3 p-6" role="alert">
          <p className="text-sm text-destructive">{getAssessmentErrorMessage(query.error, "Unable to load policies.")}</p><Button variant="outline" onClick={() => query.refetch()}>Retry</Button>
        </div> : !query.data?.content.length ? <p className="p-8 text-center text-sm text-muted-foreground">{search || scope ? "No matching policies." : view === "archived" ? "No archived policies." : "No policies yet. Create your first policy to use with an assessment."}</p> : <div role="region" aria-label="Policy list" tabIndex={0} className="max-h-[55vh] overflow-y-auto"><Table>
          <TableHeader className="bg-muted/40"><TableRow><TableHead className="pl-5">Policy name</TableHead><TableHead>Scope</TableHead><TableHead>Department</TableHead><TableHead>Status</TableHead><TableHead>Updated</TableHead><TableHead className="text-right pr-5">Actions</TableHead></TableRow></TableHeader>
          <TableBody>{query.data.content.map((policy) => <TableRow key={policy.id}>
            <TableCell className="pl-5 max-w-80">{view === "archived" ? <span>{policy.name}</span> : <button className="text-left text-foreground underline-offset-4 hover:underline" onClick={() => navigate(`${basePath}/${policy.id}?view=summary`)}>{policy.name}</button>}<p className="mt-1 max-h-20 overflow-y-auto whitespace-pre-wrap break-words text-sm text-muted-foreground">{policy.description || "No description"}</p></TableCell>
            <TableCell>{policy.ownerScope === "PERSONAL" ? "Personal" : "Organization"}</TableCell><TableCell>{departmentName(policy.departmentId)}</TableCell>
            <TableCell><Badge variant="outline" className={policy.status === "ACTIVE" ? "border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-800 dark:bg-emerald-950 dark:text-emerald-300" : undefined}>{policy.status === "ACTIVE" ? "Active" : "Archived"}</Badge></TableCell>
            <TableCell>{formatAssessmentDate(policy.updatedAt)}</TableCell><TableCell className="text-right pr-5">{view === "archived" ? hasPermission("ASSESSMENT_UPDATE") && <Button variant="outline" size="sm" disabled={restore.isPending} onClick={() => setRestoreTarget(policy)}><RotateCcw className="h-4 w-4" />Restore policy</Button> : <Button variant="outline" size="sm" onClick={() => navigate(`${basePath}/${policy.id}?view=summary`)}><Eye className="h-4 w-4" /> Details</Button>}</TableCell>
          </TableRow>)}</TableBody>
        </Table></div>}
        <div className="flex justify-between items-center border-t p-4 text-sm"><span>Page {page + 1} / {Math.max(1, query.data?.totalPages ?? 1)}</span><div className="flex gap-2">
          <Button variant="outline" size="icon" aria-label="Previous page" disabled={page === 0 || query.isFetching} onClick={() => setPage(page - 1)}><ChevronLeft className="h-4 w-4" /></Button>
          <Button variant="outline" size="icon" aria-label="Next page" disabled={!query.data || page + 1 >= query.data.totalPages || query.isFetching} onClick={() => setPage(page + 1)}><ChevronRight className="h-4 w-4" /></Button>
        </div></div>
      </CardContent></Card>
      <Dialog open={restoreTarget !== null} onOpenChange={(open) => { if (!open && !restore.isPending) setRestoreTarget(null); }}><DialogContent><DialogHeader><DialogTitle>Restore policy?</DialogTitle><DialogDescription>Restore “{restoreTarget?.name}” to ACTIVE. It can be edited and assigned again. Existing links and configurations stay unchanged.</DialogDescription></DialogHeader><DialogFooter><Button variant="outline" disabled={restore.isPending} onClick={() => setRestoreTarget(null)}>Cancel</Button><Button disabled={restore.isPending} onClick={() => restore.mutate()}>{restore.isPending ? "Saving..." : "Confirm"}</Button></DialogFooter></DialogContent></Dialog>
    </div>
  </MainLayout>;
}
