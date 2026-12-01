import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { BookOpen, FileQuestion, FolderTree, Plus, Search, Tags, Trash2, Pencil, Eye, LoaderCircle, Download, Upload, History } from "lucide-react";
import { useMemo, useState, type FormEvent } from "react";
import { toast } from "sonner";
import { MainLayout } from "@/shared/components/layout/MainLayout";
import { questionApi, questionBankApi, questionTagApi, questionTagGroupApi } from "@/features/testmanagement/api";
import { NumericInput } from "@/features/testmanagement/components/NumericInput";
import { Link } from "react-router-dom";
import { Badge } from "@/shared/components/ui/badge";
import { Button } from "@/shared/components/ui/button";
import { Card, CardContent, CardDescription, CardTitle } from "@/shared/components/ui/card";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/shared/components/ui/dialog";
import { Input } from "@/shared/components/ui/input";
import { Label } from "@/shared/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/shared/components/ui/select";
import { Textarea } from "@/shared/components/ui/textarea";
import { PaginationFooter } from "@/shared/components/datatable/table/PaginationFooter";
import { ListCardHeader } from "@/shared/components/datatable/table/ListCardHeader";
import type { QuestionBankDTO, QuestionDTO, QuestionTagDTO, QuestionTagGroupDTO } from "@/features/testmanagement/types";

type CatalogRecord = QuestionBankDTO | QuestionDTO | QuestionTagDTO | QuestionTagGroupDTO;
type LookupRecord = { id?: string | number; name?: string };
type Field = { name: string; label: string; kind?: "text" | "textarea" | "number" | "select" | "multi"; required?: boolean; maxLength?: number; options?: string[]; lookup?: "groups" | "banks" | "tags" };
type CatalogConfig = { title: string; description: string; pathName: string; queryKey: string; api: any; fields: Field[]; icon: typeof Tags; columns: { key: string; label: string }[]; emptyTitle: string; emptyDescription: string; previewMode?: boolean; showStats?: boolean; showIndex?: boolean; showListHeading?: boolean; itemLabel?: string; lookups?: { groups?: LookupRecord[]; banks?: LookupRecord[]; tags?: LookupRecord[] } };

function saveErrorMessage(error: any, fallback: string) {
  const data = error?.response?.data;
  const errors = data?.errors;
  if (errors && typeof errors === "object") {
    const details = Object.entries(errors)
      .flatMap(([field, messages]) => (Array.isArray(messages) ? messages : [messages]).map((message) => `${field}: ${String(message)}`))
      .join(" ");
    if (details) return details;
  }
  if (data?.message && data.message !== "Validation failed") return data.message;
  if (error instanceof Error && error.message && !error.message.includes("status code")) return error.message;
  return fallback;
}

function pretty(value: unknown): string {
  if (value === null || value === undefined || value === "") return "—";
  if (Array.isArray(value)) return value.join(", ") || "—";
  if (typeof value === "object") return JSON.stringify(value);
  return String(value).replaceAll("_", " ");
}

export function QuestionCatalogPage({ config }: { config: CatalogConfig }) {
  const queryClient = useQueryClient();
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(0);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editing, setEditing] = useState<CatalogRecord | null>(null);
  const [viewing, setViewing] = useState<CatalogRecord | null>(null);
  const [historyQuestion, setHistoryQuestion] = useState<QuestionDTO | null>(null);
  const [importOpen, setImportOpen] = useState(false);
  const [importBankId, setImportBankId] = useState("");
  const [importFile, setImportFile] = useState<File | null>(null);
  const [batchOpen, setBatchOpen] = useState(false);
  const [batchMode, setBatchMode] = useState<"create" | "update">("create");
  const [selectedQuestionIds, setSelectedQuestionIds] = useState<string[]>([]);
  const [batchJson, setBatchJson] = useState("[\n  {}\n]");
  const [exportFormat, setExportFormat] = useState<"EXCEL" | "CSV">("EXCEL");
  const [form, setForm] = useState<Record<string, any>>({});
  const recordsQuery = useQuery({ queryKey: [config.queryKey, page, search], queryFn: () => config.api.getPage({ page, size: 10 }, search) });
  const groupsQuery = useQuery({ queryKey: ["questionTagGroups", "lookup", config.previewMode], queryFn: () => config.lookups ? Promise.resolve({ content: config.lookups.groups ?? [], items: config.lookups.groups ?? [] }) : questionTagGroupApi.getPage({ page: 0, size: 100 }) });
  const banksQuery = useQuery({ queryKey: ["questionBanks", "lookup", config.previewMode], queryFn: () => config.lookups ? Promise.resolve({ content: config.lookups.banks ?? [], items: config.lookups.banks ?? [] }) : questionBankApi.getVisiblePage({ page: 0, size: 100 }) });
  const tagsQuery = useQuery({ queryKey: ["questionTags", "lookup", config.previewMode], queryFn: () => config.lookups ? Promise.resolve({ content: config.lookups.tags ?? [], items: config.lookups.tags ?? [] }) : questionTagApi.getPage({ page: 0, size: 100 }) });
  const historyQuery = useQuery({ queryKey: ["questions", "versions", historyQuestion?.id], queryFn: () => questionApi.getVersions(String(historyQuestion?.id)), enabled: !!historyQuestion });
  const records: CatalogRecord[] = recordsQuery.data?.content ?? recordsQuery.data?.items ?? [];
  const saveMutation = useMutation({
    mutationFn: async (payload: Record<string, any>) => {
      if (!editing) return config.api.create(payload as CatalogRecord);
      const updated = await config.api.update(String(editing.id), { ...editing, ...payload, expectedLockVersion: (editing as any).lockVersion } as CatalogRecord);
      if (config.queryKey !== "questions" || (updated as QuestionDTO).type !== "QUIZ" || !Array.isArray(payload.options) || payload.options.length === 0) return updated;
      const withOptions = await questionApi.setOptions(String(updated.id), { options: payload.options, expectedLockVersion: (updated as QuestionDTO).lockVersion });
      const correctOptionIds = (withOptions.options ?? []).filter((option: { isCorrect?: boolean; id?: string | number }) => option.isCorrect && option.id).map((option: { id?: string | number }) => String(option.id));
      return correctOptionIds.length > 0 ? questionApi.setAnswers(String(withOptions.id), { correctOptionIds, expectedLockVersion: withOptions.lockVersion }) : withOptions;
    },
    onSuccess: async () => { await queryClient.invalidateQueries({ queryKey: [config.queryKey] }); setDialogOpen(false); toast.success(editing ? "Updated successfully." : "Created successfully."); },
    onError: (error: any) => toast.error(saveErrorMessage(error, "Unable to save this record.")),
  });
  const deleteMutation = useMutation({
    mutationFn: (record: CatalogRecord) => config.queryKey === "questions"
      ? questionApi.deleteVersioned(String(record.id), (record as QuestionDTO).lockVersion)
      : config.api.delete(String(record.id)),
    onSuccess: async () => { await queryClient.invalidateQueries({ queryKey: [config.queryKey] }); toast.success("Deleted successfully."); },
    onError: (error: any) => toast.error(error?.response?.data?.message || "Unable to delete this record."),
  });
  const importMutation = useMutation({
    mutationFn: () => questionApi.importQuestions(importBankId, importFile as File),
    onSuccess: async (result) => { await queryClient.invalidateQueries({ queryKey: ["questions"] }); setImportOpen(false); setImportFile(null); toast.success(`Imported ${result.importedCount} questions.`); },
    onError: (error: any) => toast.error(error?.response?.data?.message || "Unable to import questions."),
  });
  const batchMutation = useMutation({
    mutationFn: (questions: QuestionDTO[]) => batchMode === "create" ? questionApi.createBatch(questions) : questionApi.updateBatch(questions),
    onSuccess: async (saved) => { await queryClient.invalidateQueries({ queryKey: ["questions"] }); setBatchOpen(false); if (batchMode === "update") setSelectedQuestionIds([]); toast.success(`${batchMode === "create" ? "Created" : "Updated"} ${saved.length} questions.`); },
    onError: (error: any) => toast.error(saveErrorMessage(error, `Unable to ${batchMode} questions.`)),
  });
  const statusMutation = useMutation({
    mutationFn: (record: QuestionDTO) => {
      const command = { expectedLockVersion: record.lockVersion };
      if (record.status === "ARCHIVED") return questionApi.restore(String(record.id), command);
      return questionApi.archive(String(record.id), command);
    },
    onSuccess: async () => { await queryClient.invalidateQueries({ queryKey: ["questions"] }); toast.success("Question status updated."); },
    onError: (error: any) => toast.error(error?.response?.data?.message || "Unable to update question status."),
  });
  const restoreVersionMutation = useMutation({
    mutationFn: (versionNumber: number) => questionApi.restoreVersion(String(historyQuestion?.id), versionNumber, { expectedLockVersion: historyQuestion?.lockVersion }),
    onSuccess: async () => { await queryClient.invalidateQueries({ queryKey: ["questions"] }); setHistoryQuestion(null); toast.success("Question version restored."); },
    onError: (error: any) => toast.error(error?.response?.data?.message || "Unable to restore this version."),
  });
  const pageCount = Math.max(1, Math.ceil((recordsQuery.data?.totalElements ?? records.length) / 10));
  const stats = useMemo(() => ({ total: recordsQuery.data?.totalElements ?? records.length, active: records.filter((item) => item.status === "ACTIVE").length }), [records, recordsQuery.data?.totalElements]);

  const openCreate = () => {
    setEditing(null);
    setForm(config.queryKey === "questions" ? {
      type: "QUIZ",
      quizType: "SINGLE_CHOICE",
      difficulty: "EASY",
      points: 1,
      options: JSON.stringify([
        { content: "Option A", isCorrect: true },
        { content: "Option B", isCorrect: false },
      ], null, 2),
    } : {});
    setDialogOpen(true);
  };
  const openEdit = (record: CatalogRecord) => { setEditing(record); setForm({ ...record }); setDialogOpen(true); };
  const openBatchUpdate = () => {
    const selectedQuestions = records.filter((record): record is QuestionDTO => selectedQuestionIds.includes(String(record.id)));
    setBatchMode("update");
    setBatchJson(JSON.stringify(selectedQuestions.map((question) => ({ ...question, expectedLockVersion: question.lockVersion })), null, 2));
    setBatchOpen(true);
  };
  const downloadFile = (blob: Blob, fileName: string) => { const url = URL.createObjectURL(blob); const link = document.createElement("a"); link.href = url; link.download = fileName; link.click(); window.setTimeout(() => URL.revokeObjectURL(url), 1000); };
  const downloadTemplate = async () => { try { downloadFile(await questionApi.getImportTemplate(), "question-template.xlsx"); } catch { toast.error("Unable to download the question template."); } };
  const downloadExport = async () => { try { downloadFile(await questionApi.exportQuestions({ ids: [], search }, exportFormat === "CSV" ? "CSV" : "EXCEL"), `questions.${exportFormat === "CSV" ? "csv" : "xlsx"}`); } catch { toast.error("Unable to export questions."); } };
  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const payload = { ...form };
    const oversizedField = config.fields.find((field) => field.maxLength && typeof payload[field.name] === "string" && payload[field.name].length > field.maxLength);
    if (oversizedField) { toast.error(`${oversizedField.label} must be at most ${oversizedField.maxLength} characters.`); return; }
    for (const field of config.fields.filter((item) => item.kind === "multi")) {
      const rawValue = payload[field.name];
      if (typeof rawValue === "string") {
        try { payload[field.name] = rawValue.trim() ? JSON.parse(rawValue) : []; }
        catch { toast.error(`${field.label} must contain valid JSON.`); return; }
      }
    }
    if (config.queryKey === "questions") {
      if (String(payload.content ?? "").length > 10000) { toast.error("Question content must be at most 10000 characters."); return; }
      if (String(payload.explanation ?? "").length > 10000) { toast.error("Explanation must be at most 10000 characters."); return; }
      if (String(payload.answer ?? "").length > 2000) { toast.error("Answer must be at most 2000 characters."); return; }
      const options = Array.isArray(payload.options) ? payload.options : [];
      if (payload.quizType !== "SHORT_ANSWER" && (options.length < 2 || options.length > 10)) { toast.error("Add between 2 and 10 answer options."); return; }
      if (options.some((option: any) => String(option?.content ?? "").length > 2000)) { toast.error("Each answer option must be at most 2000 characters."); return; }
      const normalized = options.map((option: any) => String(option?.content ?? "").trim().replace(/\\s+/g, " ").toLowerCase()).filter(Boolean);
      if (new Set(normalized).size !== normalized.length) { toast.error("Answer options must be unique."); return; }
    }
    saveMutation.mutate(payload);
  };
  const lookupOptions = (lookup: Field["lookup"]) => {
    if (lookup === "groups") return (groupsQuery.data?.content ?? groupsQuery.data?.items ?? []).map((item) => ({ id: item.id, name: (item as any).name }));
    if (lookup === "banks") return (banksQuery.data?.content ?? banksQuery.data?.items ?? []).map((item) => ({ id: item.id, name: (item as any).name }));
    if (lookup === "tags") return (tagsQuery.data?.content ?? tagsQuery.data?.items ?? []).map((item) => ({ id: item.id, name: (item as any).name }));
    return [];
  };

  return <MainLayout pathName={{ [config.pathName]: config.title }}>
    <div className="mx-auto flex w-full max-w-7xl flex-col gap-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div><div className="mb-2 flex items-center gap-2 text-sm text-muted-foreground"><config.icon className="h-4 w-4 text-primary" /> Question workspace</div><h1 className="text-3xl font-semibold tracking-tight">{config.title}</h1><p className="mt-1 text-muted-foreground">{config.description}</p></div>
        <div className="flex flex-wrap gap-2"><Button onClick={openCreate} className="gap-2"><Plus className="h-4 w-4" /> Add new</Button>{config.queryKey === "questions" && <><Button variant="outline" onClick={() => { setBatchMode("create"); setBatchJson("[\n  {}\n]"); setBatchOpen(true); }}>Batch create</Button><Button variant="outline" disabled={selectedQuestionIds.length === 0} onClick={openBatchUpdate}>Batch update ({selectedQuestionIds.length})</Button><Button variant="outline" onClick={() => setImportOpen(true)}><Upload className="mr-2 h-4 w-4" /> Import</Button><Button variant="outline" onClick={downloadTemplate}><Download className="mr-2 h-4 w-4" /> Template</Button><Select value={exportFormat} onValueChange={(value) => setExportFormat(value as "EXCEL" | "CSV")}><SelectTrigger className="w-28"><SelectValue /></SelectTrigger><SelectContent><SelectItem value="EXCEL">Excel</SelectItem><SelectItem value="CSV">CSV</SelectItem></SelectContent></Select><Button variant="outline" onClick={downloadExport}><Download className="mr-2 h-4 w-4" /> Export</Button></>}</div>
      </div>

      {config.previewMode && <div className="flex flex-col gap-3 rounded-lg border border-amber-300 bg-amber-50 p-4 text-sm text-amber-950 sm:flex-row sm:items-center sm:justify-between"><p><strong>Local preview</strong> — changes are kept in memory and reset when this page reloads.</p><nav className="flex flex-wrap gap-2">{[{ path: "/preview/question-tag-groups", label: "Groups" }, { path: "/preview/question-tags", label: "Tags" }, { path: "/preview/question-banks", label: "Banks" }].map((item) => <Button key={item.path} asChild size="sm" variant="outline"><Link to={item.path}>{item.label}</Link></Button>)}</nav></div>}

      {config.showStats !== false && <div className="grid gap-4 sm:grid-cols-2">
        <Card><CardContent className="flex items-center justify-between p-5"><div><p className="text-sm text-muted-foreground">Total records</p><p className="mt-1 text-2xl font-semibold">{stats.total}</p></div><div className="rounded-xl bg-primary/10 p-3 text-primary"><config.icon className="h-5 w-5" /></div></CardContent></Card>
        <Card><CardContent className="flex items-center justify-between p-5"><div><p className="text-sm text-muted-foreground">Active on this page</p><p className="mt-1 text-2xl font-semibold">{stats.active}</p></div><div className="rounded-xl bg-emerald-500/10 p-3 text-emerald-600"><BookOpen className="h-5 w-5" /></div></CardContent></Card>
      </div>}

      <Card className="overflow-hidden py-0"><ListCardHeader className="justify-start" summary={config.showListHeading === false && stats.total > 0 ? `Showing ${records.length} of ${stats.total} ${config.itemLabel ?? "records"}` : undefined}><div className="relative w-full sm:w-[220px]"><Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" /><Input className="h-10 pl-9" placeholder="Search..." value={search} onChange={(event) => { setPage(0); setSearch(event.target.value); }} /></div>{config.showListHeading !== false && <div className="ml-auto"><CardTitle className="text-lg">Records</CardTitle><CardDescription>{config.description}</CardDescription></div>}</ListCardHeader>
        <CardContent className="p-0">
          {recordsQuery.isLoading ? <div className="flex justify-center p-12 text-muted-foreground"><LoaderCircle className="h-5 w-5 animate-spin" /></div> : recordsQuery.isError ? <div className="p-10 text-center text-sm text-destructive">Unable to load records. Please try again.</div> : records.length === 0 ? <div className="flex flex-col items-center px-6 py-14 text-center"><div className="mb-4 rounded-2xl bg-muted p-4 text-muted-foreground"><FileQuestion className="h-7 w-7" /></div><p className="font-medium">{config.emptyTitle}</p><p className="mt-1 max-w-sm text-sm text-muted-foreground">{config.emptyDescription}</p><Button variant="outline" className="mt-5" onClick={openCreate}><Plus className="mr-2 h-4 w-4" /> Create the first record</Button></div> : <div className="overflow-x-auto"><table className="w-full min-w-[720px] text-left text-sm"><thead className="bg-muted/30 text-xs uppercase tracking-wide text-muted-foreground"><tr>{config.queryKey === "questions" && <th className="w-10 px-3 py-3"><input aria-label="Select all questions on this page" type="checkbox" checked={records.length > 0 && records.every((record) => selectedQuestionIds.includes(String(record.id)))} onChange={(event) => setSelectedQuestionIds((current) => event.target.checked ? [...new Set([...current, ...records.filter((record) => record.status !== "ARCHIVED").map((record) => String(record.id))])] : current.filter((id) => !records.some((record) => String(record.id) === id)))} /></th>}{config.showIndex && <th className="w-14 px-5 py-3 font-medium">#</th>}{config.columns.map((column) => <th key={column.key} className="px-5 py-3 font-medium">{column.label}</th>)}<th className="px-5 py-3 text-right font-medium">Actions</th></tr></thead><tbody className="divide-y">{records.map((record: CatalogRecord, index: number) => <tr key={String(record.id)} className="transition-colors hover:bg-muted/20">{config.queryKey === "questions" && <td className="px-3 py-4"><input aria-label={`Select question ${String(record.id)}`} type="checkbox" disabled={record.status === "ARCHIVED"} checked={selectedQuestionIds.includes(String(record.id))} onChange={(event) => setSelectedQuestionIds((current) => event.target.checked ? [...current, String(record.id)] : current.filter((id) => id !== String(record.id)))} /></td>}{config.showIndex && <td className="px-5 py-4 text-muted-foreground">{page * 10 + index + 1}</td>}{config.columns.map((column) => <td key={column.key} className="max-w-sm px-5 py-4"><div className={column.key === "name" || column.key === "content" ? "font-medium" : "text-muted-foreground"}>{column.key === "status" ? <Badge variant={record.status === "ACTIVE" ? "default" : "secondary"}>{pretty(record.status)}</Badge> : <span className="line-clamp-2">{pretty((record as any)[column.key])}</span>}</div></td>)}<td className="px-5 py-4"><div className="flex justify-end gap-1"><Button size="icon" variant="ghost" title="View" onClick={() => setViewing(record)}><Eye className="h-4 w-4" /></Button>{config.queryKey === "questions" && <><Button size="icon" variant="ghost" title="Version history" onClick={() => setHistoryQuestion(record as QuestionDTO)}><History className="h-4 w-4" /></Button><Button size="sm" variant="outline" disabled={statusMutation.isPending} onClick={() => statusMutation.mutate(record as QuestionDTO)}>{record.status === "ARCHIVED" ? "Restore" : "Archive"}</Button></>}<Button size="icon" variant="ghost" title="Edit" disabled={record.status === "ARCHIVED"} onClick={() => openEdit(record)}><Pencil className="h-4 w-4" /></Button><Button size="icon" variant="ghost" title={record.status === "ARCHIVED" ? "Delete archived question" : "Delete"} className="text-destructive hover:text-destructive" disabled={deleteMutation.isPending || (config.queryKey === "questions" && (record as QuestionDTO).status !== "ARCHIVED")} onClick={() => { const confirmation = config.queryKey === "questions" ? "Delete this archived question? Questions used in an assessment cannot be deleted." : "Are you sure you want to delete this record?"; if (window.confirm(confirmation)) deleteMutation.mutate(record); }}><Trash2 className="h-4 w-4" /></Button></div></td></tr>)}</tbody></table></div>}
          <PaginationFooter page={page} totalPages={pageCount} onPageChange={setPage} />
        </CardContent>
      </Card>
    </div>

    <Dialog open={dialogOpen} onOpenChange={setDialogOpen}><DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-2xl"><DialogHeader><DialogTitle>{editing ? "Edit" : "Create"} {config.title.toLowerCase()}</DialogTitle><DialogDescription>Enter the information below to {editing ? "update this record" : "add a new record"}.</DialogDescription></DialogHeader><form onSubmit={submit} className="grid gap-4 sm:grid-cols-2">{config.fields.map((field) => <div key={field.name} className={`grid gap-2 ${field.kind === "textarea" || field.kind === "multi" ? "sm:col-span-2" : ""}`}><Label htmlFor={`catalog-${field.name}`}>{field.label}{field.required && <span className="text-destructive"> *</span>}</Label>{field.kind === "select" || field.lookup ? <Select value={form[field.name] ?? ""} onValueChange={(value) => setForm((current) => {
      if (config.queryKey !== "questions") return { ...current, [field.name]: value };
      if (field.name === "quizType") {
        const options = value === "TRUE_FALSE"
          ? [{ content: "True", isCorrect: true }, { content: "False", isCorrect: false }]
          : value === "SHORT_ANSWER" ? [] : [{ content: "Option A", isCorrect: true }, { content: "Option B", isCorrect: false }];
        return { ...current, quizType: value, options: JSON.stringify(options, null, 2), answer: value === "SHORT_ANSWER" ? current.answer ?? "" : undefined };
      }
      if (field.name === "type") {
        return { ...current, type: value, quizType: value === "QUIZ" ? current.quizType ?? "SINGLE_CHOICE" : undefined, options: value === "QUIZ" ? current.options : "[]", answer: undefined };
      }
      return { ...current, [field.name]: value };
    })}><SelectTrigger id={`catalog-${field.name}`}><SelectValue placeholder={`Select ${field.label.toLowerCase()}`} /></SelectTrigger><SelectContent>{field.lookup ? lookupOptions(field.lookup).map((option) => <SelectItem key={String(option.id)} value={String(option.id)}>{option.name || String(option.id)}</SelectItem>) : field.options?.map((option) => <SelectItem key={option} value={option}>{pretty(option)}</SelectItem>)}</SelectContent></Select> : field.kind === "multi" ? <Textarea id={`catalog-${field.name}`} rows={4} value={typeof form[field.name] === "string" ? form[field.name] : JSON.stringify(form[field.name] ?? [], null, 2)} onChange={(event) => setForm((current) => ({ ...current, [field.name]: event.target.value }))} placeholder="Enter a valid JSON array" /> : field.kind === "textarea" ? <Textarea id={`catalog-${field.name}`} rows={field.name === "content" ? 4 : 3} required={field.required} maxLength={field.maxLength} value={form[field.name] ?? ""} onChange={(event) => setForm((current) => ({ ...current, [field.name]: event.target.value }))} /> : (field.kind === "number" ? <NumericInput id={`catalog-${field.name}`} required={field.required} value={form[field.name] ?? ""} onValueChange={(next) => setForm((current) => ({ ...current, [field.name]: next }))} /> : <Input id={`catalog-${field.name}`} type="text" required={field.required} maxLength={field.maxLength} value={form[field.name] ?? ""} onChange={(event) => setForm((current) => ({ ...current, [field.name]: event.target.value }))} />)}</div>)}<DialogFooter className="sm:col-span-2"><Button type="button" variant="outline" onClick={() => setDialogOpen(false)}>Cancel</Button><Button type="submit" disabled={saveMutation.isPending}>{saveMutation.isPending ? "Saving..." : "Save"}</Button></DialogFooter></form></DialogContent></Dialog>

    <Dialog open={!!viewing} onOpenChange={(open) => !open && setViewing(null)}><DialogContent className="sm:max-w-xl"><DialogHeader><DialogTitle>Record details</DialogTitle><DialogDescription>Full details for this {config.title.toLowerCase()} record.</DialogDescription></DialogHeader><div className="grid gap-4 sm:grid-cols-2">{config.fields.map((field) => <div key={field.name} className="min-w-0"><p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">{field.label}</p><p className="mt-1 break-words text-sm">{pretty((viewing as any)?.[field.name])}</p></div>)}</div><DialogFooter><Button variant="outline" onClick={() => setViewing(null)}>Close</Button></DialogFooter></DialogContent></Dialog>

    {config.queryKey === "questions" && <Dialog open={batchOpen} onOpenChange={setBatchOpen}><DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-2xl"><DialogHeader><DialogTitle>Batch {batchMode} questions</DialogTitle><DialogDescription>{batchMode === "create" ? "Paste an array of question objects in JSON format. Each question must include a bankId." : "Paste an array of updated question objects. Each question must include its id and expectedLockVersion."}</DialogDescription></DialogHeader><Textarea rows={14} spellCheck={false} value={batchJson} onChange={(event) => setBatchJson(event.target.value)} className="font-mono text-xs" /><DialogFooter><Button variant="outline" onClick={() => setBatchOpen(false)}>Cancel</Button><Button disabled={batchMutation.isPending} onClick={() => { try { const payload = JSON.parse(batchJson); if (!Array.isArray(payload) || payload.length === 0) throw new Error("Enter a non-empty JSON array."); if (batchMode === "update" && payload.some((question) => !question?.id || question.expectedLockVersion === undefined)) throw new Error("Every question must include id and expectedLockVersion."); batchMutation.mutate(payload); } catch (error) { toast.error(error instanceof Error ? error.message : "Enter valid JSON."); } }}>{batchMutation.isPending ? "Saving..." : `${batchMode === "create" ? "Create" : "Update"} questions`}</Button></DialogFooter></DialogContent></Dialog>}

    {config.queryKey === "questions" && <Dialog open={importOpen} onOpenChange={setImportOpen}><DialogContent className="sm:max-w-lg"><DialogHeader><DialogTitle>Import questions</DialogTitle><DialogDescription>Select a Question Bank and upload a completed Excel or CSV file.</DialogDescription></DialogHeader><div className="grid gap-4"><div className="grid gap-2"><Label htmlFor="import-bank">Question Bank</Label><Select value={importBankId} onValueChange={setImportBankId}><SelectTrigger id="import-bank"><SelectValue placeholder="Select a Question Bank" /></SelectTrigger><SelectContent>{(banksQuery.data?.content ?? banksQuery.data?.items ?? []).map((bank) => <SelectItem key={String(bank.id)} value={String(bank.id)}>{(bank as any).name || String(bank.id)}</SelectItem>)}</SelectContent></Select></div><div className="grid gap-2"><Label htmlFor="import-file">Question file</Label><Input id="import-file" type="file" accept=".xlsx,.csv" onChange={(event) => setImportFile(event.target.files?.[0] ?? null)} /></div>{importFile && <p className="text-sm text-muted-foreground">Selected: {importFile.name}</p>}</div><DialogFooter><Button type="button" variant="outline" onClick={() => setImportOpen(false)}>Cancel</Button><Button disabled={!importBankId || !importFile || importMutation.isPending} onClick={() => importMutation.mutate()}>{importMutation.isPending ? "Importing..." : "Import questions"}</Button></DialogFooter></DialogContent></Dialog>}

    <Dialog open={!!historyQuestion} onOpenChange={(open) => !open && setHistoryQuestion(null)}><DialogContent className="max-h-[85vh] overflow-y-auto sm:max-w-2xl"><DialogHeader><DialogTitle>Question version history</DialogTitle><DialogDescription>Review previous revisions and restore a version when needed.</DialogDescription></DialogHeader>{historyQuery.isLoading ? <div className="flex justify-center p-8"><LoaderCircle className="h-5 w-5 animate-spin" /></div> : historyQuery.isError ? <p className="text-sm text-destructive">Unable to load question history.</p> : <div className="space-y-3">{(historyQuery.data ?? []).map((version) => <div key={`${version.id}-${version.revisionNumber}`} className="flex items-start justify-between gap-4 rounded-lg border p-4"><div className="min-w-0"><div className="flex items-center gap-2"><Badge variant="secondary">Revision {version.revisionNumber}</Badge><span className="text-sm text-muted-foreground">{pretty(version.status)}</span></div><p className="mt-2 line-clamp-3 text-sm">{version.content}</p></div><Button size="sm" variant="outline" disabled={restoreVersionMutation.isPending || historyQuestion?.status === "ARCHIVED"} onClick={() => version.revisionNumber && restoreVersionMutation.mutate(version.revisionNumber)}>Restore</Button></div>)}</div>}<DialogFooter><Button variant="outline" onClick={() => setHistoryQuestion(null)}>Close</Button></DialogFooter></DialogContent></Dialog>
  </MainLayout>;
}

export const questionCatalogIcons = { groups: FolderTree, tags: Tags, banks: BookOpen, questions: FileQuestion };


