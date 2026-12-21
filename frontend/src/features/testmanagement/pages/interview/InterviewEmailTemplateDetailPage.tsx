import { useParams, Link, useNavigate } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowLeft, Check, Pencil } from "lucide-react";
import { interviewEmailTemplateApi } from "@/features/testmanagement/api/interview-email-template.api";
import { PageScaffold } from "@/shared/components/page/PageScaffold";
import { Button } from "@/shared/components/ui/button";
import { Badge } from "@/shared/components/ui/badge";
import { toast } from "sonner";

export default function InterviewEmailTemplateDetailPage() {
  const { variant: rawVariant, version: rawVersion } = useParams();
  const variant = Number(rawVariant), version = Number(rawVersion);
  const navigate = useNavigate(), client = useQueryClient();
  const query = useQuery({ queryKey: ["email-template-detail", variant, version], queryFn: async () => {
    const [versions, active] = await Promise.all([interviewEmailTemplateApi.versions(variant), interviewEmailTemplateApi.active(variant)]);
    const item = versions.find(entry => entry.version === version);
    if (!item) throw new Error("Template version not found");
    const preview = await interviewEmailTemplateApi.preview(variant, { subject: item.subject, body: item.body });
    return { item, active, preview };
  }, enabled: (variant === 1 || variant === 2) && Number.isInteger(version) && version > 0, retry: false });
  const apply = useMutation({ mutationFn: () => interviewEmailTemplateApi.activate(variant, version), onSuccess: () => { toast.success(`Version ${version} applied`); void client.invalidateQueries({ queryKey: ["email-template-detail", variant, version] }); void client.invalidateQueries({ queryKey: ["interview-email-template-list"] }); }, onError: () => toast.error("Could not apply this template.") });
  return <PageScaffold title="Email template details" description="Review the invitation before applying it." pathName={{ "interview-email-templates": "Email templates" }}>
    <div className="flex flex-wrap items-center justify-between gap-2"><Button type="button" variant="outline" onClick={() => navigate("/interview-email-templates")}><ArrowLeft />Back</Button>{query.data && <div className="flex flex-wrap gap-2"><Button variant="outline" asChild><Link to={`/interview-email-templates/${variant}/${version}/edit`}><Pencil />Edit</Link></Button><Button disabled={apply.isPending || query.data.active.version === version} onClick={() => apply.mutate()}><Check />{query.data.active.version === version ? "Active" : "Apply version"}</Button></div>}</div>
    {query.isLoading ? <p>Loading template…</p> : query.isError || !query.data ? <p role="alert">Could not load this template.</p> : <div className="space-y-5 rounded-xl border bg-card p-6"><div className="flex flex-wrap items-center gap-2"><h2 className="text-lg font-semibold">{query.data.item.subject}</h2>{query.data.active.version === version ? <Badge>Active</Badge> : <Badge variant="outline">Saved</Badge>}</div><p className="text-sm text-muted-foreground">Version {version} · {variant === 2 ? "With scheduled time" : "Without scheduled time"} · {new Date(query.data.item.createdAt).toLocaleString()} · {query.data.item.createdBy}</p><div className="rounded-lg border p-4"><h3 className="mb-3 font-medium">Email preview</h3><p className="mb-2 text-sm font-medium">{query.data.preview.subject}</p><iframe title="Email preview" sandbox="" className="min-h-96 w-full rounded border bg-white" srcDoc={query.data.preview.body} /></div><p className="text-sm text-muted-foreground">Applying this version affects new invitations. Emails already queued keep their selected version.</p></div>}
  </PageScaffold>;
}
