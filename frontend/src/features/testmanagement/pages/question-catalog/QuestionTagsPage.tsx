import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Archive, Eye, LoaderCircle, Pencil, Plus, Search, Tags, Trash2, Undo2 } from "lucide-react";
import { useState, type FormEvent } from "react";
import { toast } from "sonner";
import { questionTagApi, questionTagGroupApi } from "@/features/testmanagement/api";
import type { QuestionTagDTO } from "@/features/testmanagement/types";
import { MainLayout } from "@/shared/components/layout/MainLayout";
import { Badge } from "@/shared/components/ui/badge";
import { Button } from "@/shared/components/ui/button";
import { Card, CardContent } from "@/shared/components/ui/card";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/shared/components/ui/dialog";
import { Input } from "@/shared/components/ui/input";
import { Label } from "@/shared/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/shared/components/ui/select";
import { PaginationFooter } from "@/shared/components/datatable/table/PaginationFooter";
import { ListCardHeader } from "@/shared/components/datatable/table/ListCardHeader";

const PAGE_SIZE = 10;

export default function QuestionTagsPage() {
  const queryClient = useQueryClient();
  const [page, setPage] = useState(0);
  const [search, setSearch] = useState("");
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<QuestionTagDTO | null>(null);
  const [viewing, setViewing] = useState<QuestionTagDTO | null>(null);
  const [form, setForm] = useState<QuestionTagDTO>({ name: "", groupId: "" });
  const tagsQuery = useQuery({
    queryKey: ["questionTags", "management", page, search],
    queryFn: () => questionTagApi.getPage({ page, size: PAGE_SIZE }, search),
  });
  const groupsQuery = useQuery({
    queryKey: ["questionTagGroups", "tagManagementLookup"],
    queryFn: () => questionTagGroupApi.getPage({ page: 0, size: 100 }),
  });
  const tags = tagsQuery.data?.content ?? tagsQuery.data?.items ?? [];
  const groups = groupsQuery.data?.content ?? groupsQuery.data?.items ?? [];
  const totalPages = Math.max(1, tagsQuery.data?.totalPages ?? 1);

  const saveMutation = useMutation({
    mutationFn: (payload: QuestionTagDTO) => editing
      ? questionTagApi.update(String(editing.id), { ...payload, expectedLockVersion: editing.lockVersion })
      : questionTagApi.create(payload),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["questionTags"] });
      setFormOpen(false);
      toast.success(editing ? "Updated successfully." : "Created successfully.");
    },
    onError: (error: any) => toast.error(error?.response?.data?.message || "Unable to save this tag."),
  });
  const deleteMutation = useMutation({
    mutationFn: (id: string) => questionTagApi.delete(id),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["questionTags"] });
      toast.success("Deleted successfully.");
    },
    onError: (error: any) => toast.error(error?.response?.data?.message || "Unable to delete this tag."),
  });
  const statusMutation = useMutation({
    mutationFn: (tag: QuestionTagDTO) => tag.status === "ACTIVE"
      ? questionTagApi.archive(String(tag.id), { expectedLockVersion: tag.lockVersion })
      : questionTagApi.activate(String(tag.id), { expectedLockVersion: tag.lockVersion }),
    onSuccess: async (_updatedTag, tag) => {
      await queryClient.invalidateQueries({ queryKey: ["questionTags"] });
      toast.success(tag.status === "ACTIVE" ? "Tag deactivated." : "Tag activated.");
    },
    onError: (error: any) => toast.error(error?.response?.data?.message || "Unable to change tag status."),
  });

  const openCreate = () => {
    setEditing(null);
    setForm({ name: "", groupId: "" });
    setFormOpen(true);
  };
  const openEdit = (tag: QuestionTagDTO) => {
    setEditing(tag);
    setForm({ ...tag });
    setFormOpen(true);
  };
  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const name = form.name?.trim() ?? "";
    if (name.length < 2 || name.length > 50) { toast.error("Tag name must be 2 to 50 characters."); return; }
    if (!form.groupId) { toast.error("Choose a tag group."); return; }
    saveMutation.mutate({ ...form, name });
  };

  return <MainLayout pathName={{ "question-tags": "Question Tags" }}>
    <div className="mx-auto flex w-full max-w-7xl flex-col gap-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <div className="mb-2 flex items-center gap-2 text-sm text-muted-foreground"><Tags className="h-4 w-4 text-primary" /> Question workspace</div>
          <h1 className="text-3xl font-semibold tracking-tight">Question Tags</h1>
          <p className="mt-1 text-muted-foreground">Label questions by group for easy search and reuse.</p>
        </div>
        <Button onClick={openCreate} className="gap-2"><Plus className="h-4 w-4" /> Add new</Button>
      </div>

      <Card className="overflow-hidden py-0">
        <ListCardHeader className="justify-start" summary={tagsQuery.data?.totalElements ? `Showing ${tags.length} of ${tagsQuery.data.totalElements} tags` : undefined}>
          <div className="relative w-full sm:w-[220px]"><Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" /><Input className="h-10 pl-9" placeholder="Search..." value={search} onChange={(event) => { setPage(0); setSearch(event.target.value); }} /></div>
        </ListCardHeader>
        <CardContent className="p-0">
          {tagsQuery.isLoading ? <div className="flex justify-center p-12 text-muted-foreground"><LoaderCircle className="h-5 w-5 animate-spin" /></div>
            : tagsQuery.isError ? <div className="p-10 text-center text-sm text-destructive">Unable to load tags. Please try again.</div>
              : tags.length === 0 ? <div className="flex flex-col items-center px-6 py-14 text-center"><div className="mb-4 rounded-2xl bg-muted p-4 text-muted-foreground"><Tags className="h-7 w-7" /></div><p className="font-medium">No question tags yet</p><p className="mt-1 max-w-sm text-sm text-muted-foreground">Create a tag and assign it to a group to organize questions.</p><Button variant="outline" className="mt-5" onClick={openCreate}><Plus className="mr-2 h-4 w-4" /> Create the first record</Button></div>
                : <div className="overflow-x-auto"><table className="w-full min-w-[760px] text-left text-sm"><thead className="bg-muted/30 text-xs uppercase tracking-wide text-muted-foreground"><tr><th className="w-14 px-5 py-3 font-medium">#</th><th className="px-5 py-3 font-medium">Tag name</th><th className="px-5 py-3 font-medium">Group</th><th className="px-5 py-3 font-medium">Status</th><th className="px-5 py-3 text-right font-medium">Actions</th></tr></thead><tbody className="divide-y">{tags.map((tag, index) => <tr key={String(tag.id)} className="transition-colors hover:bg-muted/20"><td className="px-5 py-4 text-muted-foreground">{page * PAGE_SIZE + index + 1}</td><td className="px-5 py-4 font-medium">{tag.name || "—"}</td><td className="px-5 py-4 text-muted-foreground">{tag.groupName || groups.find((group) => String(group.id) === String(tag.groupId))?.name || "—"}</td><td className="px-5 py-4"><Badge variant={tag.status === "ACTIVE" ? "default" : "secondary"}>{tag.status === "ACTIVE" ? "Active" : "Inactive"}</Badge></td><td className="px-5 py-4"><div className="flex justify-end gap-1"><Button size="icon" variant="ghost" title="View" onClick={() => setViewing(tag)}><Eye className="h-4 w-4" /></Button><Button size="icon" variant="ghost" title="Edit" onClick={() => openEdit(tag)}><Pencil className="h-4 w-4" /></Button><Button size="icon" variant="ghost" title={tag.status === "ACTIVE" ? "Deactivate" : "Activate"} disabled={statusMutation.isPending} onClick={() => statusMutation.mutate(tag)}>{tag.status === "ACTIVE" ? <Archive className="h-4 w-4" /> : <Undo2 className="h-4 w-4" />}</Button><Button size="icon" variant="ghost" title="Delete" className="text-destructive hover:text-destructive" disabled={deleteMutation.isPending} onClick={() => { if (window.confirm("Are you sure you want to delete this tag?")) deleteMutation.mutate(String(tag.id)); }}><Trash2 className="h-4 w-4" /></Button></div></td></tr>)}</tbody></table></div>}
          <PaginationFooter page={page} totalPages={totalPages} onPageChange={setPage} />
        </CardContent>
      </Card>
    </div>

    <Dialog open={formOpen} onOpenChange={setFormOpen}><DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-2xl"><DialogHeader><DialogTitle>{editing ? "Edit question tag" : "Create question tag"}</DialogTitle><DialogDescription>Enter the information below to {editing ? "update this record" : "add a new record"}.</DialogDescription></DialogHeader><form onSubmit={submit} className="grid gap-4 sm:grid-cols-2"><div className="grid gap-2"><Label htmlFor="tag-name">Tag name <span className="text-destructive">*</span></Label><Input id="tag-name" required minLength={2} maxLength={50} value={form.name ?? ""} onChange={(event) => setForm((current) => ({ ...current, name: event.target.value }))} /></div><div className="grid gap-2"><Label htmlFor="tag-group">Tag group <span className="text-destructive">*</span></Label><Select value={form.groupId ?? ""} onValueChange={(value) => setForm((current) => ({ ...current, groupId: value }))}><SelectTrigger id="tag-group"><SelectValue placeholder="Select tag group" /></SelectTrigger><SelectContent>{groups.map((group) => <SelectItem key={String(group.id)} value={String(group.id)}>{group.name || String(group.id)}</SelectItem>)}</SelectContent></Select></div><DialogFooter className="sm:col-span-2"><Button type="button" variant="outline" onClick={() => setFormOpen(false)}>Cancel</Button><Button type="submit" disabled={saveMutation.isPending || !form.groupId}>{saveMutation.isPending ? "Saving..." : "Save"}</Button></DialogFooter></form></DialogContent></Dialog>
    <Dialog open={!!viewing} onOpenChange={(open) => !open && setViewing(null)}><DialogContent className="sm:max-w-xl"><DialogHeader><DialogTitle>Record details</DialogTitle><DialogDescription>Full details for this question tag.</DialogDescription></DialogHeader><div className="grid gap-4 sm:grid-cols-2"><div><p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">Tag name</p><p className="mt-1 text-sm">{viewing?.name || "—"}</p></div><div><p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">Group</p><p className="mt-1 text-sm">{viewing?.groupName || groups.find((group) => String(group.id) === String(viewing?.groupId))?.name || "—"}</p></div><div><p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">Status</p><p className="mt-1 text-sm">{viewing?.status || "—"}</p></div></div><DialogFooter><Button variant="outline" onClick={() => setViewing(null)}>Close</Button></DialogFooter></DialogContent></Dialog>
  </MainLayout>;
}


