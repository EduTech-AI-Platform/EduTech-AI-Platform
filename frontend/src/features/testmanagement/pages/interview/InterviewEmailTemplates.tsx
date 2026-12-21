import { useRef, useState } from "react";
import axios from "axios";
import { ArrowLeft } from "lucide-react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { interviewEmailTemplateApi } from "@/features/testmanagement/api/interview-email-template.api";
import { Button } from "@/shared/components/ui/button";
import { Input } from "@/shared/components/ui/input";
import { Badge } from "@/shared/components/ui/badge";
import { toast } from "sonner";

const defaultSubject = "Interview invitation: {{interviewName}}";
function defaultBody(variant: number) {
  return ["Hi {{candidateName}},", "", "You've been invited to an online interview. Please review the details below and confirm your participation.", "", "INTERVIEW DETAILS", "Interview: {{interviewName}}", ...(variant === 2 ? ["Start: {{startTime}}", "End: {{endTime}}"] : []), "", "{{link}}", "", "Please confirm before {{expiresAt}}.", "This link is personal and can be used once. Please don't share it with others.", "", "Best regards,", "The Interview Team"].join("\n");
}

export function InterviewEmailTemplates({ initial, onSaved, onBack }: { initial?: { variant: number; subject: string; body: string }; onSaved?: (variant: number, version: number) => void; onBack?: () => void }) {
  const [variant, setVariant] = useState(initial?.variant ?? 2);
  const [subject, setSubject] = useState(initial?.subject ?? defaultSubject);
  const [body, setBody] = useState(() => initial?.body ?? defaultBody(2));
  const bodyRef = useRef<HTMLTextAreaElement>(null);
  const [preview, setPreview] = useState<{ subject: string; body: string } | null>(null);
  const [message, setMessage] = useState("");
  const [selectedVersion, setSelectedVersion] = useState<number | null>(null);
  const client = useQueryClient();
  const versions = useQuery({ queryKey: ["interview-email-templates", variant], queryFn: () => interviewEmailTemplateApi.versions(variant), retry: false });
  const active = useQuery({ queryKey: ["interview-email-template-active", variant], queryFn: () => interviewEmailTemplateApi.active(variant), retry: false });
  const loadStatus = axios.isAxiosError(versions.error) ? versions.error.response?.status : undefined;
  const save = useMutation({ mutationFn: () => interviewEmailTemplateApi.save(variant, { subject, body }), onSuccess: result => {
    if (onSaved) { onSaved(variant, result.version); return; }
    setSelectedVersion(result.version);
    setMessage("Draft version saved. It is not yet used for outgoing email.");
    void client.invalidateQueries({ queryKey: ["interview-email-templates", variant] });
  }, onError: () => setMessage("Could not save the draft. Check the content and your permissions.") });
  const showPreview = useMutation({ mutationFn: () => interviewEmailTemplateApi.preview(variant, { subject, body }), onSuccess: result => { setPreview(result); setMessage(""); }, onError: () => setMessage("Could not preview the template. Check the variables and include {{link}}.") });
  const activate = useMutation({ mutationFn: () => interviewEmailTemplateApi.activate(variant, selectedVersion!), onSuccess: result => {
    setMessage(`Version ${result.version} applied to new invitations. Queued emails keep their selected version.`);
    toast.success(`Version ${result.version} applied`);
    void client.invalidateQueries({ queryKey: ["interview-email-template-active", variant] });
  }, onError: () => setMessage("Could not apply the version. Check your permissions and try again.") });
  function insertVariable(variable: string) {
    const input = bodyRef.current;
    if (!input) return;
    const start = input.selectionStart, end = input.selectionEnd;
    const text = `{{${variable}}}`;
    setBody(current => current.slice(0, start) + text + current.slice(end));
    requestAnimationFrame(() => { input.focus(); input.setSelectionRange(start + text.length, start + text.length); });
  }
  return <>
    <div className="flex flex-wrap items-center justify-between gap-2">
      {onBack && <Button type="button" variant="outline" disabled={save.isPending} onClick={onBack}><ArrowLeft />Back</Button>}
    <div className="ml-auto flex flex-wrap justify-end gap-2"><Button type="button" variant="outline" onClick={() => { if (window.confirm("Replace the current editor content with the default template?")) { setSubject(defaultSubject); setBody(defaultBody(variant)); setSelectedVersion(null); setPreview(null); setMessage(""); } }}>Reset to default</Button><Button type="button" variant="outline" disabled={showPreview.isPending} onClick={() => showPreview.mutate()}>Preview</Button><Button type="button" disabled={save.isPending} onClick={() => save.mutate()}>Save draft</Button>{!onSaved && <Button type="button" disabled={selectedVersion == null || selectedVersion === active.data?.version || activate.isPending || subject !== versions.data?.find(item => item.version === selectedVersion)?.subject || body !== versions.data?.find(item => item.version === selectedVersion)?.body} onClick={() => activate.mutate()}>{selectedVersion != null && selectedVersion === active.data?.version ? "Currently active" : "Apply saved version"}</Button>}</div>
    </div>
    <section className="space-y-4 rounded-xl border bg-card p-5">
    <div><h2 className="text-lg font-semibold">Interview email templates</h2><p className="text-sm text-muted-foreground">Edit, preview, and apply a saved version for new invitations.</p></div>
    <label className="grid gap-1 text-sm font-medium">Interview schedule
      <select className="h-9 rounded-md border bg-background px-3" value={variant} onChange={event => { const next = Number(event.target.value); if ((subject !== defaultSubject || body !== defaultBody(variant)) && !window.confirm("Switching schedule type replaces the current editor content. Continue?")) return; setVariant(next); setSelectedVersion(null); setSubject(defaultSubject); setBody(defaultBody(next)); setPreview(null); setMessage(""); }}>
        <option value={2}>With scheduled time</option><option value={1}>Without scheduled time</option>
      </select>
    </label>
    {versions.isError && <div role="alert" className="space-y-2 text-sm text-destructive"><p>{loadStatus === 403 ? "You need global interview creation permission to manage email templates." : loadStatus === 401 ? "Your session has expired. Sign in again to manage email templates." : "Email templates are temporarily unavailable. Please try again."}</p><Button type="button" variant="outline" size="sm" onClick={() => void versions.refetch()}>Retry</Button></div>}
    {!onSaved && <div className="space-y-3"><div className="flex flex-wrap items-center justify-between gap-2"><h3 className="font-semibold">Saved versions</h3>{active.isError ? <span className="text-sm text-destructive">Active version unavailable</span> : active.isLoading ? <span className="text-sm text-muted-foreground">Loading active version…</span> : <span className="text-sm text-muted-foreground">{active.data?.version == null ? "Default template is active" : `Active: version ${active.data.version}${active.data.activatedAt ? ` · ${new Date(active.data.activatedAt).toLocaleString()}` : ""}`}</span>}</div>
      <div className="overflow-x-auto rounded-lg border"><table className="w-full text-left text-sm"><thead className="bg-muted/40 text-muted-foreground"><tr><th className="p-3">Version</th><th className="p-3">Subject</th><th className="p-3">Saved</th><th className="p-3">Status</th><th className="p-3"><span className="sr-only">Actions</span></th></tr></thead><tbody className="divide-y">{versions.data?.map(item => <tr key={item.version}><td className="p-3 font-medium">{item.version}</td><td className="p-3">{item.subject}</td><td className="p-3 text-muted-foreground">{new Date(item.createdAt).toLocaleString()} · {item.createdBy}</td><td className="p-3">{active.data?.version === item.version ? <Badge>Active</Badge> : <Badge variant="outline">Saved</Badge>}</td><td className="p-3 text-right"><Button type="button" variant="outline" size="sm" onClick={() => { setSelectedVersion(item.version); setSubject(item.subject); setBody(item.body); setPreview(null); setMessage(""); }}>Edit</Button></td></tr>)}</tbody></table>{versions.isSuccess && !versions.data.length && <p className="p-4 text-sm text-muted-foreground">No saved versions yet. Edit the default template and save a draft.</p>}</div>
      {selectedVersion != null && <p className="text-sm text-muted-foreground">Editing version {selectedVersion}. Saving creates a new version.</p>}
    </div>}
    <div className="grid gap-5 lg:grid-cols-2"><div className="space-y-4">
    <label className="grid gap-1 text-sm font-medium">Subject<Input value={subject} maxLength={200} onChange={event => setSubject(event.target.value)} /></label>
    <label className="grid gap-1 text-sm font-medium">Message<textarea ref={bodyRef} className="min-h-64 rounded-md border bg-background p-3 font-normal" value={body} maxLength={20000} onChange={event => setBody(event.target.value)} /></label>
    <div className="space-y-2"><p className="text-xs text-muted-foreground">Insert a variable. The message must contain {"{{link}}"}.</p><div className="flex flex-wrap gap-2">{["candidateName", "interviewName", ...(variant === 2 ? ["startTime", "endTime"] : []), "expiresAt", "link"].map(variable => <Button key={variable} type="button" variant="outline" size="sm" onClick={() => insertVariable(variable)}>{variable}</Button>)}</div></div>
    </div><div className="space-y-2"><h3 className="text-sm font-medium">Preview</h3>{preview ? <div className="space-y-2 rounded-lg border p-3"><p className="text-sm font-medium">{preview.subject}</p><iframe title="Email preview" sandbox="" className="min-h-96 w-full rounded border bg-white" srcDoc={preview.body} /></div> : <div className="grid min-h-64 place-items-center rounded-lg border border-dashed p-6 text-center text-sm text-muted-foreground">Select Preview to see an example email.</div>}</div></div>
    {message && <p role="status" className="text-sm">{message}</p>}
  </section></>;
}
