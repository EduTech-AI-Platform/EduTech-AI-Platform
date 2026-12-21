import { Link } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Archive, Eye, Pencil, Plus } from "lucide-react";
import { interviewEmailTemplateApi } from "@/features/testmanagement/api/interview-email-template.api";
import { PageScaffold } from "@/shared/components/page/PageScaffold";
import { Button } from "@/shared/components/ui/button";
import { Badge } from "@/shared/components/ui/badge";
import { toast } from "sonner";

const variableLabels: Record<string, string> = {
  candidateName: "Candidate name",
  interviewName: "Interview name",
  startTime: "Start time",
  endTime: "End time",
  expiresAt: "Confirmation deadline",
  link: "Interview link",
};

function readableSubject(subject: string) {
  return subject.replace(/\{\{\s*([A-Za-z0-9_.-]+)\s*}}/g, (_, name: string) => `[${variableLabels[name] ?? "Variable"}]`);
}

export default function InterviewEmailTemplateListPage() {
  const client = useQueryClient();
  const query = useQuery({ queryKey: ["interview-email-template-list"], queryFn: async () => Promise.all([1, 2].map(async variant => ({ variant, versions: await interviewEmailTemplateApi.versions(variant), active: await interviewEmailTemplateApi.active(variant) }))), retry: false });
  const archive = useMutation({ mutationFn: ({ variant, version }: { variant: number; version: number }) => interviewEmailTemplateApi.archive(variant, version), onSuccess: () => { toast.success("Version archived"); void client.invalidateQueries({ queryKey: ["interview-email-template-list"] }); }, onError: () => toast.error("Could not archive this version. Active versions cannot be archived.") });
  return <PageScaffold title="Interview email templates" description="Manage invitation email versions and choose the active template." pathName={{ "interview-email-templates": "Email templates" }} primaryAction={<Button asChild><Link to="/interview-email-templates/create"><Plus />Create template</Link></Button>}>
    <section className="overflow-hidden rounded-xl border bg-card"><div className="border-b p-5"><h2 className="font-semibold">Email template versions</h2><p className="mt-1 text-sm text-muted-foreground">Each schedule type has its own active version.</p></div>
      {query.isLoading ? <p className="p-5">Loading templates…</p> : query.isError ? <div role="alert" className="space-y-2 p-5"><p>Could not load email templates. Check your permissions or try again.</p><Button variant="outline" onClick={() => void query.refetch()}>Retry</Button></div> : <div className="overflow-x-auto"><table className="w-full text-left text-sm"><thead className="bg-muted/40 text-muted-foreground"><tr><th className="p-4">Template</th><th className="p-4">Version</th><th className="p-4">Last saved</th><th className="p-4">Saved by</th><th className="p-4">Status</th><th className="p-4"><span className="sr-only">Actions</span></th></tr></thead><tbody className="divide-y">{query.data?.flatMap(group => group.versions.filter(version => !version.archivedAt).map(version => <tr key={`${group.variant}-${version.version}`}><td className="p-4"><p className="font-medium">{readableSubject(version.subject)}</p><p className="text-xs text-muted-foreground">{group.variant === 2 ? "With scheduled time" : "Without scheduled time"}</p></td><td className="p-4">{version.version}</td><td className="p-4 text-muted-foreground">{new Date(version.createdAt).toLocaleString()}</td><td className="p-4 text-muted-foreground">{version.createdBy}</td><td className="p-4">{group.active.version === version.version ? <Badge>Active</Badge> : <Badge variant="outline">Saved</Badge>}</td><td className="p-4 text-right"><Button variant="ghost" size="icon" title="View details" aria-label={`View version ${version.version}`} asChild><Link to={`/interview-email-templates/${group.variant}/${version.version}`}><Eye /></Link></Button><Button variant="ghost" size="icon" title="Edit" aria-label={`Edit version ${version.version}`} asChild><Link to={`/interview-email-templates/${group.variant}/${version.version}/edit`}><Pencil /></Link></Button><Button variant="ghost" size="icon" title={group.active.version === version.version ? "Apply another version before archiving" : "Archive"} aria-label={`Archive version ${version.version}`} disabled={archive.isPending || group.active.version === version.version} onClick={() => { if (window.confirm(`Archive version ${version.version}? Queued emails will keep using it.`)) archive.mutate({ variant: group.variant, version: version.version }); }}><Archive /></Button></td></tr>))}</tbody></table>{query.data?.every(group => group.versions.every(version => !!version.archivedAt)) && <p className="p-5 text-sm text-muted-foreground">No templates saved yet. Create one to get started.</p>}</div>}
    </section>
  </PageScaffold>;
}
