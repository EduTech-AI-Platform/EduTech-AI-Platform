import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowLeft, Code2, Download, Eye, FileUp, LoaderCircle, Pencil, Plus, Search, Trash2 } from "lucide-react";
import { useEffect, useState, type FormEvent } from "react";
import { Link, useLocation, useNavigate, useParams } from "react-router-dom";
import { toast } from "sonner";
import { questionApi, questionBankApi } from "@/features/testmanagement/api";
import type { CodingLanguage, CodingQuestionConfigDTO, CodingTestCaseDTO, QuestionDTO } from "@/features/testmanagement/types";
import { MainLayout } from "@/shared/components/layout/MainLayout";
import { Badge } from "@/shared/components/ui/badge";
import { Button } from "@/shared/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/shared/components/ui/card";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/shared/components/ui/dialog";
import { Input } from "@/shared/components/ui/input";
import { Label } from "@/shared/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/shared/components/ui/select";
import { Textarea } from "@/shared/components/ui/textarea";
import { ListCardHeader } from "@/shared/components/datatable/table/ListCardHeader";
import { PaginationFooter } from "@/shared/components/datatable/table/PaginationFooter";

const CODING_BANK_PAGE_SIZE = 10;

const languageOptions: { value: CodingLanguage; label: string }[] = [
  { value: "JAVA", label: "Java" },
  { value: "CPP", label: "C++" },
  { value: "PYTHON", label: "Python" },
];

const blankCase = (visibility: CodingTestCaseDTO["visibility"], orderIndex: number, points = 0): CodingTestCaseDTO => ({
  visibility,
  input: "",
  expectedOutput: "",
  points,
  orderIndex,
});

function emptyProblem(bankId = ""): QuestionDTO {
  return {
    bankId,
    type: "CODING",
    contentFormat: "MARKDOWN",
    difficulty: "EASY",
    content: "",
    points: 1,
    estimatedDurationSeconds: 900,
    codingConfig: {
      inputDescription: "",
      outputDescription: "",
      constraints: "",
      timeLimitMs: 2000,
      memoryLimitMb: 256,
      networkAccessAllowed: false,
      fileSystemAccessAllowed: false,
      processLimit: 1,
      languages: [{ language: "JAVA", starterCode: "" }],
      testCases: [blankCase("SAMPLE", 0), blankCase("HIDDEN", 1, 1)],
    },
  };
}

function problemError(problem: QuestionDTO): string | undefined {
  const config = problem.codingConfig;
  if (!problem.bankId) return "Choose a coding Question Bank.";
  if (!problem.content?.trim()) return "Enter the coding problem statement.";
  if (problem.content.length > 10000) return "The problem statement must be 10,000 characters or fewer.";
  if (!config?.languages.length) return "Choose at least one programming language.";
  if (config.timeLimitMs < 100 || config.timeLimitMs > 30000) return "Time limit must be between 100 and 30,000 ms.";
  if (config.memoryLimitMb < 16 || config.memoryLimitMb > 2048) return "Memory limit must be between 16 and 2,048 MB.";
  if ((config.processLimit ?? 1) < 1 || (config.processLimit ?? 1) > 16) return "Process limit must be between 1 and 16.";
  if (config.testCases.length > 100) return "A problem can have at most 100 test cases.";
  if (!config.testCases.some((testCase) => testCase.visibility === "SAMPLE")) return "Add at least one sample test case.";
  if (!config.testCases.some((testCase) => testCase.visibility === "HIDDEN")) return "Add at least one hidden test case.";
  if (config.testCases.some((testCase) => !testCase.input.trim() || !testCase.expectedOutput.trim()
    || testCase.input.length > 50000 || testCase.expectedOutput.length > 50000
    || testCase.points < 0 || testCase.points > 100 || !/^\d+(\.\d{1,2})?$/.test(String(testCase.points)))) {
    return "Every test case needs input and output (up to 50,000 characters) and 0 to 100 points with at most two decimals.";
  }
  const testCasePoints = config.testCases.reduce((total, testCase) => total + testCase.points, 0);
  if (Math.round(testCasePoints * 100) !== Math.round((problem.points ?? 0) * 100)) {
    return `Test case points must add up to the problem points (${problem.points ?? 0}). Current total: ${testCasePoints.toFixed(2)}.`;
  }
  if (config.languages.some((language) => language.starterCode.length > 30000)) return "Starter code must be 30,000 characters or fewer.";
  return undefined;
}

function explainError(error: any): string {
  const errors = error?.response?.data?.errors;
  if (errors && typeof errors === "object") {
    const details = Object.entries(errors).flatMap(([field, messages]) =>
      (Array.isArray(messages) ? messages : [messages]).map((message) => `${field}: ${String(message)}`),
    ).join(" ");
    if (details) return details;
  }
  return error?.response?.data?.message || error?.message || "The request could not be completed.";
}

function download(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = filename;
  anchor.click();
  URL.revokeObjectURL(url);
}

export default function CodingProblemsPage() {
  const location = useLocation();
  const navigate = useNavigate();
  const { id: routeProblemId } = useParams();
  const isEditorPage = location.pathname.endsWith("/create") || location.pathname.endsWith("/edit");
  const queryClient = useQueryClient();
  const [editing, setEditing] = useState<QuestionDTO | null>(null);
  const [form, setForm] = useState<QuestionDTO>(emptyProblem());
  const [viewingBankId, setViewingBankId] = useState<string | null>(null);
  const [bankSearch, setBankSearch] = useState("");
  const [bankPage, setBankPage] = useState(0);
  const [importOpen, setImportOpen] = useState(false);
  const [importBankId, setImportBankId] = useState("");
  const [importFile, setImportFile] = useState<File | null>(null);

  const banksQuery = useQuery({
    queryKey: ["questionBanks", "coding-problems"],
    queryFn: () => questionBankApi.getVisiblePage({ page: 0, size: 100 }, undefined, { ids: [], questionType: "CODING", status: "DRAFT" }),
  });
  const banks = banksQuery.data?.content ?? banksQuery.data?.items ?? [];
  const codingBanksQuery = useQuery({
    queryKey: ["questionBanks", "coding-problems", "all-statuses"],
    queryFn: () => questionBankApi.getVisiblePage({ page: 0, size: 100 }, undefined, { ids: [], questionType: "CODING" }),
  });
  const codingBanks = codingBanksQuery.data?.content ?? codingBanksQuery.data?.items ?? [];
  const filteredCodingBanks = codingBanks.filter((bank) => bank.name?.toLowerCase().includes(bankSearch.trim().toLowerCase()));
  const totalBankPages = Math.max(1, Math.ceil(filteredCodingBanks.length / CODING_BANK_PAGE_SIZE));
  const safeBankPage = Math.min(bankPage, totalBankPages - 1);
  const visibleCodingBanks = filteredCodingBanks.slice(safeBankPage * CODING_BANK_PAGE_SIZE, (safeBankPage + 1) * CODING_BANK_PAGE_SIZE);
  const viewingBank = codingBanks.find((bank) => String(bank.id) === viewingBankId);
  const bankProblemsQuery = useQuery({
    queryKey: ["codingProblems", "bank", viewingBankId],
    queryFn: () => questionApi.getPage({ page: 0, size: 100, sort: "updatedAt,desc" }, undefined, {
      ids: [], type: "CODING", bankId: viewingBankId ?? undefined,
    }),
    enabled: Boolean(viewingBankId),
  });
  const bankProblems = (bankProblemsQuery.data?.content ?? bankProblemsQuery.data?.items ?? []).filter((problem) => problem.type === "CODING");
  useEffect(() => {
    if (!isEditorPage) return;
    if (!routeProblemId) {
      setEditing(null);
      setForm(emptyProblem(new URLSearchParams(location.search).get("bankId") ?? ""));
      return;
    }
    const routeProblem = (location.state as { problem?: QuestionDTO } | null)?.problem;
    if (routeProblem) {
      setEditing(routeProblem);
      setForm({ ...routeProblem, codingConfig: routeProblem.codingConfig ?? emptyProblem().codingConfig });
      return;
    }
    questionApi.getById(routeProblemId).then((problem) => {
      if (problem.type !== "CODING") return toast.error("Coding problem not found.");
      setEditing(problem);
      setForm({ ...problem, codingConfig: problem.codingConfig ?? emptyProblem().codingConfig });
    }).catch((error) => toast.error(explainError(error)));
  }, [isEditorPage, routeProblemId, location.state, location.search]);
  const saveMutation = useMutation({
    mutationFn: async (payload: QuestionDTO) => editing
      ? questionApi.update(String(editing.id), { ...payload, expectedLockVersion: editing.lockVersion })
      : questionApi.create(payload),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["codingProblems"] });
      await queryClient.invalidateQueries({ queryKey: ["questions"] });
      navigate("/coding-problems");
      toast.success(editing ? "Coding problem updated." : "Coding problem created and activated.");
    },
    onError: (error) => toast.error(explainError(error)),
  });
  const deleteBankMutation = useMutation({
    mutationFn: (id: string) => questionBankApi.delete(id),
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["questionBanks"] }),
      ]);
      toast.success("Empty coding Question Bank deleted.");
    },
    onError: (error) => toast.error(explainError(error)),
  });
  const importMutation = useMutation({
    mutationFn: () => questionApi.importQuestions(importBankId, importFile as File),
    onSuccess: async (result) => {
      await queryClient.invalidateQueries({ queryKey: ["codingProblems"] });
      setImportOpen(false);
      setImportFile(null);
      toast.success(`Imported ${result.importedCount} coding problems.`);
    },
    onError: (error) => toast.error(explainError(error)),
  });

  const openCreate = () => navigate("/coding-problems/create");
  const updateConfig = (patch: Partial<CodingQuestionConfigDTO>) => setForm((current) => ({
    ...current,
    codingConfig: { ...emptyProblem().codingConfig!, ...current.codingConfig, ...patch },
  }));
  const updateCase = (index: number, patch: Partial<CodingTestCaseDTO>) => {
    const currentCases = form.codingConfig?.testCases ?? [];
    updateConfig({ testCases: currentCases.map((item, itemIndex) => itemIndex === index ? { ...item, ...patch } : item) });
  };
  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const message = problemError(form);
    if (message) return toast.error(message);
    saveMutation.mutate({
      ...form,
      type: "CODING",
      contentFormat: "MARKDOWN",
      codingConfig: { ...form.codingConfig!, processLimit: form.codingConfig!.processLimit ?? 1 },
    });
  };

  const editorForm = (
    <form onSubmit={submit} className="mx-auto w-full max-w-5xl space-y-5">
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-[1.5fr_1fr_1fr]"><div className="grid content-start gap-2"><Label>Question Bank (required)</Label><Select value={form.bankId ?? ""} onValueChange={(value) => setForm((current) => ({ ...current, bankId: value }))} disabled={Boolean(editing) || banks.length === 0}><SelectTrigger className="w-full"><SelectValue placeholder="Choose a coding Question Bank" /></SelectTrigger><SelectContent>{banks.map((bank) => <SelectItem key={String(bank.id)} value={String(bank.id)}>{bank.name}</SelectItem>)}</SelectContent></Select>{!editing && <Button asChild type="button" variant="outline" className="justify-start"><Link to="/coding-problems/banks/create">Create a coding Question Bank</Link></Button>}{!editing && !banksQuery.isLoading && banks.length === 0 && <p className="text-xs text-amber-700">No active coding banks yet. Create one here to attach this problem.</p>}</div><div className="grid content-start gap-2"><Label>Difficulty</Label><Select value={form.difficulty ?? "EASY"} onValueChange={(value) => setForm((current) => ({ ...current, difficulty: value as QuestionDTO["difficulty"] }))}><SelectTrigger className="w-full"><SelectValue /></SelectTrigger><SelectContent><SelectItem value="EASY">Easy</SelectItem><SelectItem value="MEDIUM">Medium</SelectItem><SelectItem value="HARD">Hard</SelectItem></SelectContent></Select></div><div className="grid content-start gap-2"><Label>Points</Label><Input type="number" min="0.25" max="100" step="0.25" value={form.points ?? 1} onChange={(event) => setForm((current) => ({ ...current, points: Number(event.target.value) }))} /></div></div>
      <div className="grid gap-2"><Label>Problem statement (Markdown)</Label><Textarea rows={9} value={form.content ?? ""} onChange={(event) => setForm((current) => ({ ...current, content: event.target.value }))} placeholder="# Problem title\nDescribe the task, input, output, and examples." /></div>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4"><div className="grid gap-2"><Label>Estimated duration (sec)</Label><Input type="number" min="10" max="7200" value={form.estimatedDurationSeconds ?? 900} onChange={(event) => setForm((current) => ({ ...current, estimatedDurationSeconds: Number(event.target.value) }))} /></div><div className="grid gap-2"><Label>Time limit (ms)</Label><Input type="number" min="100" max="30000" value={form.codingConfig?.timeLimitMs ?? 2000} onChange={(event) => updateConfig({ timeLimitMs: Number(event.target.value) })} /></div><div className="grid gap-2"><Label>Memory limit (MB)</Label><Input type="number" min="16" max="2048" value={form.codingConfig?.memoryLimitMb ?? 256} onChange={(event) => updateConfig({ memoryLimitMb: Number(event.target.value) })} /></div><div className="grid gap-2"><Label>Process limit</Label><Input type="number" min="1" max="16" value={form.codingConfig?.processLimit ?? 1} onChange={(event) => updateConfig({ processLimit: Number(event.target.value) })} /></div></div>
      <div className="grid gap-4 sm:grid-cols-2"><div className="grid gap-2"><Label>Input description</Label><Textarea rows={5} className="min-h-32 resize-y" value={form.codingConfig?.inputDescription ?? ""} onChange={(event) => updateConfig({ inputDescription: event.target.value })} placeholder="Describe the input format and constraints." /></div><div className="grid gap-2"><Label>Output description</Label><Textarea rows={5} className="min-h-32 resize-y" value={form.codingConfig?.outputDescription ?? ""} onChange={(event) => updateConfig({ outputDescription: event.target.value })} placeholder="Describe the expected output format." /></div></div>
      <div className="grid gap-2"><Label>Constraints</Label><Textarea rows={3} className="resize-y" value={form.codingConfig?.constraints ?? ""} onChange={(event) => updateConfig({ constraints: event.target.value })} /></div>
      <fieldset className="space-y-3 rounded-lg border p-4"><legend className="px-1 text-sm font-medium">Sandbox policy settings</legend><p className="text-xs text-muted-foreground">Stored for the future execution service. Code execution and policy enforcement are not available in this application yet.</p><div className="flex flex-wrap gap-5"><label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={form.codingConfig?.networkAccessAllowed ?? false} onChange={(event) => updateConfig({ networkAccessAllowed: event.target.checked })} />Allow network access</label><label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={form.codingConfig?.fileSystemAccessAllowed ?? false} onChange={(event) => updateConfig({ fileSystemAccessAllowed: event.target.checked })} />Allow file system access</label></div></fieldset>
      <fieldset className="space-y-3 rounded-lg border p-4"><legend className="px-1 text-sm font-medium">Supported languages</legend><div className="flex flex-wrap gap-5">{languageOptions.map((option) => { const languages = form.codingConfig?.languages ?? []; const selected = languages.some((language) => language.language === option.value); return <label key={option.value} className="flex items-center gap-2 text-sm"><input type="checkbox" checked={selected} onChange={() => updateConfig({ languages: selected ? languages.filter((language) => language.language !== option.value) : [...languages, { language: option.value, starterCode: "" }] })} />{option.label}</label>; })}</div>{(form.codingConfig?.languages ?? []).map((language) => <div key={language.language} className="grid gap-2"><Label>{language.language} starter code</Label><Textarea rows={4} className="font-mono text-xs" value={language.starterCode} onChange={(event) => updateConfig({ languages: form.codingConfig!.languages.map((item) => item.language === language.language ? { ...item, starterCode: event.target.value } : item) })} /></div>)}</fieldset>
      <fieldset className="space-y-3 rounded-lg border p-4"><legend className="px-1 text-sm font-medium">Test cases</legend><p className="text-sm text-muted-foreground">Total case points: <span className="font-medium text-foreground">{(form.codingConfig?.testCases ?? []).reduce((total, testCase) => total + testCase.points, 0).toFixed(2)} / {Number(form.points ?? 0).toFixed(2)}</span>. The total must match the problem points.</p>{(["SAMPLE", "HIDDEN"] as const).map((visibility) => <section key={visibility} className="space-y-3"><div className="flex items-center justify-between"><div><h3 className="text-sm font-semibold">{visibility === "SAMPLE" ? "Sample cases" : "Hidden cases"}</h3><p className="text-xs text-muted-foreground">{visibility === "SAMPLE" ? "Examples visible in the review." : "Private checks for assessment evaluation."}</p></div><Button type="button" variant="outline" size="sm" onClick={() => updateConfig({ testCases: [...(form.codingConfig?.testCases ?? []), blankCase(visibility, form.codingConfig?.testCases.length ?? 0)] })}><Plus className="mr-1 h-4 w-4" /> Add case</Button></div>{(form.codingConfig?.testCases ?? []).map((testCase, index) => testCase.visibility === visibility && <div key={`${visibility}-${index}`} className="grid gap-3 rounded-md border bg-muted/10 p-3 sm:grid-cols-[1fr_1fr_100px_auto]"><div className="grid gap-1"><Label>Input</Label><Textarea rows={3} value={testCase.input} onChange={(event) => updateCase(index, { input: event.target.value })} /></div><div className="grid gap-1"><Label>Expected output</Label><Textarea rows={3} value={testCase.expectedOutput} onChange={(event) => updateCase(index, { expectedOutput: event.target.value })} /></div><div className="grid gap-1"><Label>Points</Label><Input type="number" min="0" step="0.01" value={testCase.points} onChange={(event) => updateCase(index, { points: Number(event.target.value) })} /></div><Button type="button" size="icon" variant="ghost" className="self-end text-destructive" aria-label="Remove test case" onClick={() => updateConfig({ testCases: (form.codingConfig?.testCases ?? []).filter((_, itemIndex) => itemIndex !== index).map((item, itemIndex) => ({ ...item, orderIndex: itemIndex })) })}><Trash2 className="h-4 w-4" /></Button></div>)}</section>)}</fieldset>
      <div className="flex justify-end gap-3"><Button type="button" variant="outline" onClick={() => navigate("/coding-problems")}>Cancel</Button><Button type="submit" disabled={saveMutation.isPending || (!editing && (banksQuery.isLoading || banks.length === 0))}>{saveMutation.isPending ? "Saving..." : editing ? "Save changes" : "Create active problem"}</Button></div>
    </form>
  );

  return <MainLayout pathName={{ "coding-problems": "Coding Problems" }}>
    {!isEditorPage && <div className="mx-auto flex w-full max-w-7xl flex-col gap-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div><div className="mb-2 flex items-center gap-2 text-sm text-muted-foreground"><Code2 className="h-4 w-4 text-primary" /> Assessment management</div><h1 className="text-3xl font-semibold tracking-tight">Coding Problems</h1><p className="mt-1 text-muted-foreground">Create, review, and maintain coding problems and their test cases.</p></div>
      <div className="flex flex-wrap gap-2"><Button variant="outline" asChild><Link to="/coding-problems/banks/create"><Plus className="mr-2 h-4 w-4" /> New Question Bank</Link></Button><Button variant="outline" onClick={() => setImportOpen(true)}><FileUp className="mr-2 h-4 w-4" /> Import</Button><Button variant="outline" onClick={async () => { try { download(await questionApi.exportQuestions({ ids: [], type: "CODING" }), "coding-problems.xlsx"); } catch (error) { toast.error(explainError(error)); } }}>Export</Button><Button onClick={openCreate}><Plus className="mr-2 h-4 w-4" /> New problem</Button></div>
      </div>
      <Card className="overflow-hidden py-0">
        <ListCardHeader className="justify-between" summary={codingBanks.length > 0 ? `Showing ${filteredCodingBanks.length} of ${codingBanks.length} banks` : undefined}>
          <div className="relative w-full sm:w-[220px]"><Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" /><Input className="h-10 pl-9" placeholder="Search banks..." value={bankSearch} onChange={(event) => { setBankPage(0); setBankSearch(event.target.value); }} /></div>
        </ListCardHeader>
        <CardContent className="p-0">
          {codingBanksQuery.isLoading ? <div className="flex justify-center p-8 text-muted-foreground"><LoaderCircle className="h-5 w-5 animate-spin" /></div>
            : codingBanksQuery.isError ? <div className="p-8 text-center text-sm text-destructive">Unable to load coding Question Banks.</div>
              : codingBanks.length === 0 ? <div className="p-8 text-center text-sm text-muted-foreground">No coding Question Banks found. Create one to organize your problems.</div>
                : filteredCodingBanks.length === 0 ? <div className="p-8 text-center text-sm text-muted-foreground">No coding Question Banks match this search.</div>
                : <div className="overflow-x-auto"><table className="w-full min-w-[720px] text-left text-sm"><thead className="bg-muted/20 text-xs uppercase tracking-wide text-muted-foreground"><tr><th className="w-14 px-5 py-3 font-medium">#</th><th className="px-5 py-3 font-medium">Question Bank</th><th className="px-4 py-3 font-medium">Problems</th><th className="px-4 py-3 font-medium">Status</th><th className="px-5 py-3 text-right font-medium">Actions</th></tr></thead><tbody className="divide-y">{visibleCodingBanks.map((bank, index) => { const count = bank.questionCount ?? 0; return <tr key={String(bank.id)} className="hover:bg-muted/20"><td className="px-5 py-4 text-muted-foreground">{safeBankPage * CODING_BANK_PAGE_SIZE + index + 1}</td><td className="px-5 py-4 font-medium">{bank.name}</td><td className="px-4 py-4 text-muted-foreground">{bank.questionCount ?? "—"}</td><td className="px-4 py-4"><Badge variant={bank.status === "PUBLISHED" ? "default" : "secondary"}>{bank.status ?? "UNKNOWN"}</Badge></td><td className="px-5 py-4"><div className="flex justify-end gap-1">{count > 0 && <Button size="icon" variant="ghost" title="View problems" aria-label="View problems" onClick={() => setViewingBankId(String(bank.id))}><Eye className="h-4 w-4" /></Button>}{bank.status === "DRAFT" && <Button size="icon" variant="ghost" title="New problem" aria-label="New problem" onClick={() => navigate(`/coding-problems/create?bankId=${bank.id}`)}><Plus className="h-4 w-4" /></Button>}{count === 0 && <Button size="icon" variant="ghost" className="text-destructive" title="Delete empty Question Bank" aria-label="Delete empty Question Bank" disabled={deleteBankMutation.isPending} onClick={() => { if (window.confirm(`Delete empty Question Bank “${bank.name}”?`)) deleteBankMutation.mutate(String(bank.id)); }}><Trash2 className="h-4 w-4" /></Button>}</div></td></tr>; })}</tbody></table></div>}
          {!codingBanksQuery.isLoading && !codingBanksQuery.isError && filteredCodingBanks.length > 0 && <PaginationFooter page={safeBankPage} totalPages={totalBankPages} onPageChange={setBankPage} />}
        </CardContent>
      </Card>
    </div>}

    {isEditorPage && <div className="mx-auto flex w-full max-w-5xl flex-col gap-5 pb-6">
      <Button asChild variant="outline" size="sm" className="self-start"><Link to="/coding-problems"><ArrowLeft className="mr-2 h-4 w-4" /> Back to coding problems</Link></Button>
      <Card><CardHeader><CardTitle>{editing ? "Edit coding problem" : "Create coding problem"}</CardTitle><CardDescription>Save the problem as active after the required content and test cases pass validation.</CardDescription></CardHeader><CardContent>{editorForm}</CardContent></Card>
    </div>}

    <Dialog open={importOpen} onOpenChange={setImportOpen}><DialogContent className="sm:max-w-lg"><DialogHeader><DialogTitle>Import coding problems</DialogTitle><DialogDescription>Use the coding problem template and provide each problem configuration in the codingConfig column.</DialogDescription></DialogHeader><div className="grid gap-4"><div className="flex justify-end"><Button type="button" variant="link" className="h-auto p-0" onClick={async () => { try { download(await questionApi.getCodingImportTemplate(), "coding-question-template.xlsx"); } catch (error) { toast.error(explainError(error)); } }}><Download className="mr-1 h-4 w-4" /> Download coding template</Button></div><div className="grid gap-2"><Label>Question Bank</Label><Select value={importBankId} onValueChange={setImportBankId}><SelectTrigger><SelectValue placeholder="Choose a coding set" /></SelectTrigger><SelectContent>{banks.map((bank) => <SelectItem key={String(bank.id)} value={String(bank.id)}>{bank.name}</SelectItem>)}</SelectContent></Select></div><div className="grid gap-2"><Label>CSV or Excel file</Label><Input type="file" accept=".csv,.xlsx" onChange={(event) => setImportFile(event.target.files?.[0] ?? null)} /></div></div><DialogFooter><Button variant="outline" onClick={() => setImportOpen(false)}>Cancel</Button><Button disabled={!importBankId || !importFile || importMutation.isPending} onClick={() => importMutation.mutate()}>{importMutation.isPending ? "Importing..." : "Import"}</Button></DialogFooter></DialogContent></Dialog>
    <Dialog open={Boolean(viewingBankId)} onOpenChange={(open) => { if (!open) setViewingBankId(null); }}><DialogContent className="sm:max-w-2xl"><DialogHeader><DialogTitle>Problems in {viewingBank?.name ?? "Question Bank"}</DialogTitle><DialogDescription>Select a problem to review its statement, configuration, and test cases.</DialogDescription></DialogHeader>{bankProblemsQuery.isLoading ? <div className="flex justify-center p-10 text-muted-foreground"><LoaderCircle className="h-5 w-5 animate-spin" /></div> : bankProblemsQuery.isError ? <p className="py-8 text-center text-sm text-destructive">Unable to load problems for this Question Bank.</p> : bankProblems.length === 0 ? <p className="py-8 text-center text-sm text-muted-foreground">No coding problems found in this Question Bank.</p> : <div className="max-h-[60vh] divide-y overflow-y-auto rounded-md border">{bankProblems.map((problem) => { const title = problem.content?.split("\n").find((line) => line.trim())?.replace(/^#+\s*/, "") || "Untitled problem"; return <div key={String(problem.id)} className="flex items-center justify-between gap-4 p-4"><div className="min-w-0"><p className="truncate font-medium">{title}</p><p className="mt-1 text-xs text-muted-foreground">{problem.difficulty} · {problem.points} points · {problem.status}</p></div><div className="flex shrink-0 gap-1"><Button asChild size="icon" variant="ghost" title="Review problem" aria-label={`Review ${title}`} onClick={() => setViewingBankId(null)}><Link to={`/coding-problems/${problem.id}/review`}><Eye className="h-4 w-4" /></Link></Button>{problem.status === "ARCHIVED" ? <Button size="icon" variant="ghost" title="Archived problems cannot be edited" aria-label={`Edit ${title} unavailable`} disabled><Pencil className="h-4 w-4" /></Button> : <Button asChild size="icon" variant="ghost" title="Edit problem" aria-label={`Edit ${title}`} onClick={() => setViewingBankId(null)}><Link to={`/coding-problems/${problem.id}/edit`}><Pencil className="h-4 w-4" /></Link></Button>}</div></div>; })}</div>}<DialogFooter><Button variant="outline" onClick={() => setViewingBankId(null)}>Close</Button></DialogFooter></DialogContent></Dialog>
  </MainLayout>;
}
