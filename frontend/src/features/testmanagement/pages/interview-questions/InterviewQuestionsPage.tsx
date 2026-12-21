import { PageHeader } from "@/shared/components/page/PageHeader";
import { useRef, useState } from "react";
import { isAxiosError } from "axios";
import { Eye, FileQuestion, Flag, LoaderCircle, Plus, Search, Sparkles, Trash2 } from "lucide-react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { MainLayout } from "@/shared/components/layout/MainLayout";
import { Button } from "@/shared/components/ui/button";
import { Input } from "@/shared/components/ui/input";
import { Card, CardContent } from "@/shared/components/ui/card";
import { PaginationFooter } from "@/shared/components/datatable/table/PaginationFooter";
import { ListCardHeader } from "@/shared/components/datatable/table/ListCardHeader";
import { Textarea } from "@/shared/components/ui/textarea";
import { Switch } from "@/shared/components/ui/switch";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/shared/components/ui/dialog";
import { usePermissions } from "@/shared/hooks/usePermissions";
import { interviewApi, type Category, type InterviewQuestion, type InterviewSet, type InterviewVersion, type OutputLanguage } from "./interview-api";

const categories: Record<Category, string> = { THEORY: "Theory", PROBLEM_SOLVING: "Problem solving", CV_PROJECTS: "CV projects", EXPERIENCE: "Experience", THINKING: "Thinking" };
const field = "w-full min-w-0 rounded-md border border-input bg-background px-3 py-2 text-sm focus-visible:ring-2 focus-visible:ring-ring";
type Source = { mode: "text" | "file"; text: string; file: File | null };
const emptySource = (): Source => ({ mode: "text", text: "", file: null });
const initialCounts = (): Record<Category, number> => ({ THEORY: 1, PROBLEM_SOLVING: 1, CV_PROJECTS: 1, EXPERIENCE: 1, THINKING: 1 });

export default function InterviewQuestionsPage() {
  const { hasPermission, user } = usePermissions();
  const cache = useQueryClient();
  const sets = useQuery({ queryKey: ["interview-sets", user.email], queryFn: interviewApi.list, enabled: Boolean(user.email) });
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(0);
  const filteredSets = (sets.data ?? []).filter(item => item.title.toLocaleLowerCase("en").includes(search.trim().toLocaleLowerCase("en")));
  const totalPages = Math.max(1, Math.ceil(filteredSets.length / 10));
  const safePage = Math.min(page, totalPages - 1);
  const visibleSets = filteredSets.slice(safePage * 10, (safePage + 1) * 10);
  const [jd, setJd] = useState<Source>(emptySource);
  const [cv, setCv] = useState<Source>(emptySource);
  const hasCv = cv.mode === "text" ? Boolean(cv.text.trim()) : Boolean(cv.file);
  const [focus, setFocus] = useState("BOTH");
  const [difficulty, setDifficulty] = useState("MEDIUM");
  const [outputLanguage, setOutputLanguage] = useState<OutputLanguage>("ENGLISH");
  const [categoryCounts, setCategoryCounts] = useState<Record<Category, number>>(initialCounts);
  const count = Object.values(categoryCounts).reduce((sum, value) => sum + value, 0);
  const selected = (Object.keys(categories) as Category[]).filter(category => categoryCounts[category] > 0);
  const [prompt, setPrompt] = useState("");
  const [formOpen, setFormOpen] = useState(false);
  const [reviewOpen, setReviewOpen] = useState(false);
  const [draftSource, setDraftSource] = useState<"ai" | "manual">("ai");
  const [questions, setQuestions] = useState<InterviewQuestion[]>([]);
  const [selectedQuestions, setSelectedQuestions] = useState<Set<number>>(new Set());
  const [flaggedQuestions, setFlaggedQuestions] = useState<Set<number>>(new Set());
  const [activeQuestion, setActiveQuestion] = useState(0);
  const questionRefs = useRef<(HTMLElement | null)[]>([]);
  const [generationMode, setGenerationMode] = useState<"new" | "append" | "replace">("new");
  const [title, setTitle] = useState("");
  const [editing, setEditing] = useState<InterviewSet | null>(null);
  const [requestId, setRequestId] = useState(() => crypto.randomUUID());
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [history, setHistory] = useState<{ questionId: string; versions: InterviewVersion[] } | null>(null);
  function resetDraft() {
    setJd(emptySource()); setCv(emptySource()); setFocus("BOTH"); setDifficulty("MEDIUM"); setOutputLanguage("ENGLISH");
    setCategoryCounts(initialCounts()); setPrompt(""); setQuestions([]); setTitle("");
    setEditing(null); setDraftSource("ai"); setHistory(null); setSelectedQuestions(new Set()); setFlaggedQuestions(new Set()); setActiveQuestion(0); setGenerationMode("new"); setRequestId(crypto.randomUUID()); setError("");
  }
  async function showHistory(question: InterviewQuestion) {
    if (!editing || !question.id) return;
    setBusy(true); setError("");
    try { setHistory({ questionId: question.id, versions: await interviewApi.history(editing.id, question.id) }); }
    catch { setError("Unable to load question history."); }
    finally { setBusy(false); }
  }
  async function restoreVersion(question: InterviewQuestion, version: number) {
    if (!editing || !window.confirm("Restore this version? Unsaved changes in this set will be discarded.")) return;
    setBusy(true); setError("");
    try {
      const updated = await interviewApi.restore(editing, question, version);
      setEditing(updated); setQuestions(updated.questions); setSelectedQuestions(new Set(updated.questions.map((_, index) => index))); setFlaggedQuestions(new Set()); setTitle(updated.title); setHistory(null); await refresh();
    } catch { setError("Unable to restore this version. The set may have changed; please reload."); }
    finally { setBusy(false); }
  }
  const refresh = () => cache.invalidateQueries({ queryKey: ["interview-sets", user.email] });
  const validateSource = (source: Source, label: string, required = true) => {
    if (!required && (source.mode === "text" ? !source.text.trim() : !source.file)) return "";
    if (source.mode === "text") return !source.text.trim() ? `Please enter the ${label}.` : source.text.length > 30000 ? `${label} must not exceed 30,000 characters.` : "";
    if (!source.file) return `Please select a ${label} file.`;
    if (!/\.(pdf|docx|txt)$/i.test(source.file.name)) return `${label} must be a PDF, DOCX, or TXT file.`;
    return source.file.size === 0 || source.file.size > 5 * 1024 * 1024 ? `The ${label} file must not be empty or exceed 5 MiB.` : "";
  };
  async function generate() {
    if (editing && generationMode === "replace") return;
    const targetIndices = [...flaggedQuestions].sort((a, b) => a - b);
    const requestedCounts = generationMode === "replace" ? Object.fromEntries((Object.keys(categories) as Category[]).map(category => [category, targetIndices.filter(index => questions[index]?.category === category).length])) as Record<Category, number> : categoryCounts;
    const requestedCategories = (Object.keys(categories) as Category[]).filter(category => requestedCounts[category] > 0);
    const requestedCount = generationMode === "replace" ? targetIndices.length : count;
    const issue = validateSource(jd, "JD") || validateSource(cv, "CV", false) || (!requestedCategories.length ? "Select at least one question category." : "") || (!Number.isInteger(requestedCount) || requestedCount < 1 || requestedCount > 10 ? "The number of questions must be between 1 and 10." : "") || (generationMode === "append" && questions.length + requestedCount > 100 ? "Each set can contain at most 100 questions." : "") || (prompt.length > 4000 ? "Additional instructions must not exceed 4,000 characters." : "");
    if (issue) { setError(issue); return; }
    setError(""); setBusy(true);
    try {
      const result = await interviewApi.generate({ jdText: jd.mode === "text" ? jd.text : undefined, cvText: cv.mode === "text" ? cv.text : undefined, focus: hasCv ? focus : "JD", categories: requestedCategories, categoryCounts: requestedCounts, count: requestedCount, difficulty, additionalPrompt: prompt, outputLanguage }, jd.mode === "file" ? jd.file : null, cv.mode === "file" ? cv.file : null);
      if (generationMode === "replace") {
        const remaining = [...result];
        const updated = [...questions];
        for (const index of targetIndices) {
          const match = remaining.findIndex(question => question.category === questions[index].category);
          if (match < 0) throw new Error("Invalid generated question distribution");
          const replacement = remaining.splice(match, 1)[0];
          updated[index] = { ...replacement, id: questions[index].id, updatedAt: questions[index].updatedAt, revisionNumber: questions[index].revisionNumber };
        }
        if (remaining.length) throw new Error("Invalid generated question count");
        setQuestions(updated);
        setFlaggedQuestions(new Set());
      } else if (generationMode === "append") {
        setQuestions([...questions, ...result]);
        setSelectedQuestions(new Set([...selectedQuestions, ...result.map((_, index) => questions.length + index)]));
        setActiveQuestion(0);
      } else {
        setQuestions(result); setSelectedQuestions(new Set(result.map((_, index) => index))); setFlaggedQuestions(new Set()); setActiveQuestion(0); setTitle(""); setRequestId(crypto.randomUUID());
      }
      setDraftSource("ai"); setFormOpen(false); setReviewOpen(true);
    } catch (caught) {
      const status = isAxiosError(caught) ? caught.response?.status : undefined;
      setError(status === 400 || status === 413 ? "The JD or CV is invalid, exceeds the limit, or contains no readable text." : "Unable to connect to AI or the AI response is invalid. Please try again.");
    }
    finally { setBusy(false); }
  }
  function addQuestion() {
    if (questions.length >= 100) { setError("Each set can contain at most 100 questions."); return; }
    setSelectedQuestions(new Set([...selectedQuestions, questions.length]));
    setQuestions([...questions, { category: "THEORY", difficulty: "MEDIUM", question: "", suggestedAnswer: "" }]);
    setError("");
  }
  async function save() {
    const approved = editing ? questions : questions.filter((_, index) => selectedQuestions.has(index));
    if ((!editing && !selectedQuestions.size) || !title.trim() || title.length > 200 || !approved.length || approved.length > 100 || approved.some(q => !q.question.trim() || !q.suggestedAnswer.trim() || q.question.length > 10000 || q.suggestedAnswer.length > 10000)) { setError(editing ? "Enter a set name, valid questions, and suggested answers." : "Select questions and enter a set name, valid questions, and suggested answers."); return; }
    setError(""); setBusy(true);
    try {
      if (editing) await interviewApi.update({ ...editing, title: title.trim(), questions: approved });
      else await interviewApi.create(title.trim(), approved, requestId);
      setReviewOpen(false); resetDraft(); await refresh();
    } catch { setError("Unable to save. The set may have changed; please reload and try again."); }
    finally { setBusy(false); }
  }
  async function remove(id: string) {
    if (!window.confirm("Delete this question set?")) return;
    try {
      await interviewApi.remove(id);
      setPage(current => Math.min(current, Math.max(0, Math.ceil((filteredSets.length - 1) / 10) - 1)));
      await refresh();
    } catch { setError("Unable to delete the question set."); }
  }
  function openSet(item: InterviewSet) {
    setEditing(item); setTitle(item.title); setQuestions(item.questions.map(question => ({ ...question }))); setSelectedQuestions(new Set(item.questions.map((_, index) => index))); setFlaggedQuestions(new Set()); setActiveQuestion(0); setDraftSource("manual");
    setError(""); setReviewOpen(true);
  }
  function sourceEditor(label: string, source: Source, setSource: (value: Source) => void) {
    return <fieldset className="space-y-2 rounded-lg border p-4"><legend className="font-medium">{label} {label === "JD" ? "*" : "(optional)"}</legend><div className="flex gap-5 text-sm"><label><input type="radio" checked={source.mode === "text"} onChange={() => setSource({ ...source, mode: "text", file: null })} /> Enter text</label><label><input type="radio" checked={source.mode === "file"} onChange={() => setSource({ mode: "file", text: "", file: null })} /> Upload file</label></div>{source.mode === "text" ? <Textarea aria-label={`${label} content`} rows={5} maxLength={30000} value={source.text} onChange={e => setSource({ ...source, text: e.target.value })} /> : <><Input aria-label={`${label} file`} type="file" accept=".pdf,.docx,.txt" onChange={e => setSource({ ...source, file: e.target.files?.[0] ?? null })} /><p className="text-xs text-muted-foreground">Text-based PDF, DOCX, or TXT; maximum 5 MiB.</p></>}</fieldset>;
  }
  return <MainLayout pathName={{ "interview-questions": "Interview Questions" }}><div className="app-page">
    <PageHeader
      title="Interview questions"
      description="Build reusable question sets for interview templates and review previous versions."
      actions={hasPermission("QUESTION_CREATE") && <div className="flex flex-wrap gap-2"><Button variant="outline" onClick={() => { resetDraft(); setDraftSource("manual"); setQuestions([{ category: "THEORY", difficulty: "MEDIUM", question: "", suggestedAnswer: "" }]); setSelectedQuestions(new Set([0])); setReviewOpen(true); }}><Plus className="mr-2 h-4 w-4" />Create manually</Button><Button onClick={() => { resetDraft(); setFormOpen(true); }}><Sparkles className="mr-2 h-4 w-4" />Generate with AI</Button></div>}
    />
    {error && !formOpen && !reviewOpen && <p role="alert" className="text-sm text-destructive">{error}</p>}
    <Card className="min-w-0 gap-0 overflow-hidden py-0">
      <ListCardHeader summary={filteredSets.length > 0 ? `Showing ${visibleSets.length} / ${filteredSets.length} question sets` : undefined}>
        <div className="relative w-full min-w-0 sm:max-w-[300px]"><Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" /><Input type="search" aria-label="Search question sets" value={search} onChange={event => { setSearch(event.target.value); setPage(0); }} placeholder="Search by set name" className="!h-10 pl-9" /></div>
      </ListCardHeader>
      <CardContent className="p-0">{sets.isLoading ? <div className="flex h-48 items-center justify-center text-muted-foreground"><LoaderCircle role="status" aria-label="Loading question sets" className="h-5 w-5 animate-spin" /></div> : sets.isError ? <div role="alert" className="p-10 text-center text-sm text-destructive">Unable to load question sets. <Button variant="outline" size="sm" onClick={() => void sets.refetch()}>Retry</Button></div> : filteredSets.length === 0 ? <div className="flex flex-col items-center px-6 py-14 text-center"><div className="mb-4 rounded-2xl bg-muted p-4 text-muted-foreground"><FileQuestion className="h-7 w-7" /></div><p className="font-medium">{search.trim() ? "No question sets found" : "No question sets yet"}</p><p className="mt-1 text-sm text-muted-foreground">{search.trim() ? "Try a different name." : "Create a set manually or use AI to get started."}</p></div> : <div className="overflow-x-auto focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring" tabIndex={0} role="region" aria-label="Question set list"><table aria-label="Interview question sets" className="w-full min-w-[650px] text-left text-sm"><thead className="bg-muted/30 text-xs uppercase tracking-wide text-muted-foreground"><tr><th className="px-3 py-3 font-medium">#</th><th className="px-5 py-3 font-medium">Question set name</th><th className="px-4 py-3 font-medium">Questions</th><th className="px-4 py-3 font-medium">Updated</th><th className="px-5 py-3 text-right font-medium">Actions</th></tr></thead><tbody className="divide-y">{visibleSets.map((item, index) => <tr key={item.id} className="hover:bg-muted/40"><td className="px-3 py-4 text-muted-foreground">{safePage * 10 + index + 1}</td><td className="max-w-[360px] px-5 py-4 font-medium text-foreground"><button type="button" className="max-w-full break-words text-left hover:underline focus-visible:ring-2 focus-visible:ring-ring" onClick={() => openSet(item)}>{item.title}</button></td><td className="px-4 py-4 text-muted-foreground">{item.questions.length} {item.questions.length === 1 ? "question" : "questions"}</td><td className="px-4 py-4 text-muted-foreground">{Number.isNaN(Date.parse(item.updatedAt)) ? "—" : new Date(item.updatedAt).toLocaleDateString("en-GB")}</td><td className="px-5 py-4"><div className="flex justify-end gap-1"><Button variant="ghost" size="icon" title={hasPermission("QUESTION_UPDATE") ? "View / Edit" : "View"} aria-label={hasPermission("QUESTION_UPDATE") ? "View / Edit" : "View"} onClick={() => openSet(item)}><Eye className="h-4 w-4" /></Button>{hasPermission("QUESTION_DELETE") && <Button variant="ghost" size="icon" title="Delete" aria-label="Delete" className="text-destructive" onClick={() => void remove(item.id)}><Trash2 className="h-4 w-4" /></Button>}</div></td></tr>)}</tbody></table></div>}</CardContent>
      {!sets.isLoading && !sets.isError && <PaginationFooter page={safePage} totalPages={totalPages} onPageChange={setPage} />}
    </Card>
    <Dialog open={formOpen} onOpenChange={open => { if (!busy) { setFormOpen(open); if (!open) { if (questions.length) setReviewOpen(true); else resetDraft(); } else setError(""); } }}>
      <DialogContent className="flex max-h-[92dvh] w-[calc(100%-1.5rem)] min-w-0 flex-col gap-0 overflow-hidden p-0 sm:max-w-4xl">
        <DialogHeader className="border-b border-border px-4 py-4 pr-12 sm:px-6 sm:pr-14"><div className="flex items-start gap-3"><span className="rounded-xl bg-blue-100 p-2.5 text-blue-700"><Sparkles className="h-5 w-5" /></span><div><DialogTitle className="text-xl text-foreground">Generate interview questions with AI</DialogTitle><DialogDescription className="mt-1">The JD and any provided CV will be sent to Gemini to generate questions. Source documents are not saved with the question set.</DialogDescription></div></div></DialogHeader>
        <div className="min-h-0 min-w-0 space-y-6 overflow-y-auto px-4 py-6 sm:px-6">
          <div className="grid gap-4 lg:grid-cols-2">{sourceEditor("JD", jd, setJd)}{sourceEditor("CV", cv, setCv)}</div>
          <div className="grid gap-4 sm:grid-cols-2"><label className="space-y-2 text-sm font-medium text-foreground">Focus<select className={field} value={hasCv ? focus : "JD"} onChange={e => setFocus(e.target.value)} disabled={!hasCv}><option value="BOTH">Both JD and CV</option><option value="JD">JD</option><option value="CV">CV</option></select>{!hasCv && <span className="block text-xs font-normal text-muted-foreground">Without a CV, questions will focus on the JD.</span>}</label><label className="space-y-2 text-sm font-medium text-foreground">Difficulty<select className={field} value={difficulty} onChange={e => setDifficulty(e.target.value)}><option value="EASY">Easy</option><option value="MEDIUM">Medium</option><option value="HARD">Hard</option></select></label></div>
          <label className="block space-y-2 text-sm font-medium text-foreground">Output language<select className={field} value={outputLanguage} onChange={event => setOutputLanguage(event.target.value as OutputLanguage)}><option value="ENGLISH">English</option><option value="VIETNAMESE">Vietnamese</option><option value="JAPANESE">Japanese</option></select></label>
          {generationMode === "replace" ? <p className="rounded-lg bg-blue-50 p-4 text-sm text-blue-800">Regenerating {flaggedQuestions.size} flagged questions using their current types. Other questions will be kept.</p> : <fieldset className="rounded-xl border border-blue-100 bg-blue-50/40 p-5">
            <legend className="sr-only">Question distribution</legend>
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div><p className="font-semibold text-foreground">Question distribution</p><p className="mt-1 text-sm text-muted-foreground">Turn each question type on or off, then use its slider to set the quantity.</p></div>
              <span className="rounded-full bg-background px-3 py-1 text-sm font-semibold text-blue-700 ring-1 ring-blue-100">{count}/10 questions</span>
            </div>
            <div className="mt-5 grid gap-x-8 gap-y-5 sm:grid-cols-2">
              {(Object.entries(categories) as [Category, string][]).map(([key, label]) => {
                const enabled = categoryCounts[key] > 0;
                return <div key={key} className="space-y-2">
                  <div className="flex items-center justify-between gap-3 text-sm font-medium text-foreground">
                    <div className="flex items-center gap-2"><Switch aria-label={`Enable ${label} questions`} checked={enabled} disabled={!enabled && count >= 10} onCheckedChange={checked => setCategoryCounts(current => ({ ...current, [key]: checked ? 1 : 0 }))} /><span>{label}</span></div>
                    <span className="min-w-8 rounded-md bg-background px-2 py-1 text-center text-blue-700 ring-1 ring-blue-100">{categoryCounts[key]}</span>
                  </div>
                  <input type="range" aria-label={`Number of ${label} questions`} className="h-2 w-full cursor-pointer accent-blue-700 disabled:cursor-not-allowed disabled:opacity-40" min={0} max={10} step={1} disabled={!enabled} value={categoryCounts[key]} onChange={e => { const value = Math.min(Number(e.target.value), 10 - count + categoryCounts[key]); setCategoryCounts({ ...categoryCounts, [key]: value }); }} />
                </div>;
              })}
            </div>
            {count === 10 && selected.length < Object.keys(categories).length && <p className="mt-4 text-sm text-muted-foreground">Reduce the total to enable another type.</p>}
            {count === 0 && <p className="mt-4 text-sm text-destructive">Select at least one question.</p>}
          </fieldset>}
          <label className="block space-y-2 text-sm font-medium text-foreground">Additional instructions<Textarea className="min-h-24 bg-background" maxLength={4000} value={prompt} onChange={e => setPrompt(e.target.value)} placeholder="For example: focus on how the candidate analyzes and solves problems..." /></label>
          {error && <p role="alert" className="rounded-lg bg-red-50 p-3 text-sm text-red-700">{error}</p>}
        </div>
        <DialogFooter className="mx-0 mb-0 border-t border-border bg-background px-4 py-3 sm:px-6">{questions.length > 0 && <Button variant="outline" disabled={busy} onClick={() => { setFormOpen(false); setReviewOpen(true); setError(""); }}>Back to review</Button>}<Button disabled={busy || (generationMode === "replace" ? flaggedQuestions.size === 0 : count === 0)} onClick={() => void generate()}>{busy ? "Generating..." : "Generate questions"}</Button></DialogFooter>
      </DialogContent>
    </Dialog>
    <Dialog open={reviewOpen} onOpenChange={open => { if (!busy) { setReviewOpen(open); if (!open) resetDraft(); else setError(""); } }}>
      <DialogContent className="flex max-h-[92dvh] w-[calc(100%-1.5rem)] min-w-0 flex-col gap-0 overflow-hidden p-0 sm:max-w-4xl">
        <DialogHeader className="border-b border-border px-4 py-4 pr-12 sm:px-6 sm:pr-14">
          <DialogTitle>{editing ? "Interview question set" : draftSource === "manual" ? "Create question set manually" : "Review generated questions"}</DialogTitle>
          <DialogDescription>{editing ? (hasPermission("QUESTION_UPDATE") ? "Review the questions and save your changes." : "Review questions, suggested answers and version history.") : draftSource === "manual" ? "Add questions and select the ones to save." : "Select questions to save and flag questions to regenerate."}</DialogDescription>
        </DialogHeader>
        {!editing && questions.length > 0 && <nav aria-label="Question navigation" className="shrink-0 border-b border-border bg-background px-6 py-3 sm:px-8">
          <div className="mb-2 flex items-center justify-between gap-3 text-xs text-muted-foreground"><span className="font-medium text-foreground">Jump to a question</span><span>Blue: selected · Flag: regenerate · Ring: current</span></div>
          <div className="flex gap-2 overflow-x-auto pb-1">{questions.map((question, index) => <button key={question.id ?? index} type="button" aria-label={`Go to question ${index + 1} (${selectedQuestions.has(index) ? "selected" : "not selected"})`} aria-current={activeQuestion === index ? "location" : undefined} onClick={() => { setActiveQuestion(index); questionRefs.current[index]?.scrollIntoView({ behavior: "smooth", block: "start" }); }} className={`relative flex h-9 min-w-9 shrink-0 items-center justify-center rounded-lg border text-sm font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 focus-visible:ring-offset-2 ${selectedQuestions.has(index) ? "border-blue-600 bg-blue-600 text-white hover:bg-blue-700" : "border-border bg-muted/40 text-slate-600 hover:border-blue-300 hover:bg-blue-50"} ${activeQuestion === index ? "ring-2 ring-blue-400 ring-offset-2" : ""}`}>{index + 1}{flaggedQuestions.has(index) && <Flag aria-label="Flagged for regeneration" className="absolute -right-1 -top-1 h-3 w-3 rounded-sm bg-amber-400 p-0.5 text-amber-950" />}</button>)}</div>
        </nav>}
        <div className="min-h-0 min-w-0 flex-1 space-y-6 overflow-y-auto bg-muted/30 px-4 py-5 sm:px-6" onScroll={event => { const top = event.currentTarget.getBoundingClientRect().top + 24; const index = questionRefs.current.reduce((current, element, candidate) => element && element.getBoundingClientRect().top <= top ? candidate : current, 0); setActiveQuestion(index); }}>
          <label className="block space-y-1.5 text-sm font-medium">Question set name *<Input className="bg-background" disabled={!!editing && !hasPermission("QUESTION_UPDATE")} value={title} maxLength={200} onChange={e => setTitle(e.target.value)} /></label>
          {!editing && <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-blue-100 bg-blue-50 px-4 py-3 text-sm text-blue-900">
            <label className="flex items-center gap-2 font-medium"><input type="checkbox" aria-label="Select all questions" checked={questions.length > 0 && selectedQuestions.size === questions.length} onChange={e => setSelectedQuestions(e.target.checked ? new Set(questions.map((_, index) => index)) : new Set())} /> Select all</label>
            <span>{selectedQuestions.size} of {questions.length} selected · {flaggedQuestions.size} flagged</span>
          </div>}
          <div className="space-y-4">{questions.map((q, i) => <article key={q.id ?? i} ref={element => { questionRefs.current[i] = element; }} className="scroll-mt-4 overflow-hidden rounded-xl border border-border bg-background shadow-sm">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border bg-background px-4 py-3">
              <div className="flex items-center gap-3">{!editing && <input type="checkbox" aria-label={`Select question ${i + 1}`} checked={selectedQuestions.has(i)} onChange={e => setSelectedQuestions(current => { const next = new Set(current); if (e.target.checked) next.add(i); else next.delete(i); return next; })} />}<strong className="text-sm text-foreground">Question {i + 1} · {categories[q.category]}{q.revisionNumber ? ` · Version ${q.revisionNumber}` : ""}</strong></div>
              <div className="flex items-center gap-1">
                {!editing && draftSource === "ai" && <Button type="button" variant="ghost" size="sm" aria-label={`Flag question ${i + 1} for regeneration`} aria-pressed={flaggedQuestions.has(i)} className={flaggedQuestions.has(i) ? "bg-amber-50 text-amber-700 hover:bg-amber-100" : "text-muted-foreground hover:bg-amber-50 hover:text-amber-700"} onClick={() => setFlaggedQuestions(current => { const next = new Set(current); if (next.has(i)) next.delete(i); else next.add(i); return next; })}><Flag className="h-4 w-4" />{flaggedQuestions.has(i) ? "Flagged" : "Flag"}</Button>}
                {(!editing || (!q.id && hasPermission("QUESTION_UPDATE")) || (hasPermission("QUESTION_UPDATE") && hasPermission("QUESTION_DELETE"))) && <Button type="button" variant="ghost" size="sm" className="text-destructive hover:bg-red-50 hover:text-red-700" onClick={() => { setQuestions(questions.filter((_, index) => index !== i)); setSelectedQuestions(new Set([...selectedQuestions].filter(index => index !== i).map(index => index > i ? index - 1 : index))); setFlaggedQuestions(new Set([...flaggedQuestions].filter(index => index !== i).map(index => index > i ? index - 1 : index))); setActiveQuestion(current => Math.max(0, Math.min(current > i ? current - 1 : current, questions.length - 2))); }}>Delete</Button>}
              </div>
            </div>
            <div className="space-y-4 p-4">
              <label className="block space-y-1 text-sm font-medium">Question<Textarea aria-label={`Question ${i + 1}`} disabled={!!editing && !hasPermission("QUESTION_UPDATE")} value={q.question} maxLength={10000} onChange={e => setQuestions(questions.map((item, index) => index === i ? { ...item, question: e.target.value } : item))} /></label>
              <label className="block space-y-1 text-sm font-medium">Suggested answer<Textarea aria-label={`Suggested answer ${i + 1}`} disabled={!!editing && !hasPermission("QUESTION_UPDATE")} value={q.suggestedAnswer} maxLength={10000} onChange={e => setQuestions(questions.map((item, index) => index === i ? { ...item, suggestedAnswer: e.target.value } : item))} /></label>
              <div className="grid gap-3 sm:grid-cols-2"><label className="space-y-1 text-sm">Question type<select aria-label={`Question type ${i + 1}`} className={field} disabled={!!editing && !hasPermission("QUESTION_UPDATE")} value={q.category} onChange={e => setQuestions(questions.map((item, index) => index === i ? { ...item, category: e.target.value as Category } : item))}>{(Object.entries(categories) as [Category, string][]).map(([key, label]) => <option key={key} value={key}>{label}</option>)}</select></label><label className="space-y-1 text-sm">Difficulty<select aria-label={`Difficulty for question ${i + 1}`} className={field} disabled={!!editing && !hasPermission("QUESTION_UPDATE")} value={q.difficulty ?? "MEDIUM"} onChange={e => setQuestions(questions.map((item, index) => index === i ? { ...item, difficulty: e.target.value as NonNullable<InterviewQuestion["difficulty"]> } : item))}><option value="EASY">Easy</option><option value="MEDIUM">Medium</option><option value="HARD">Hard</option></select></label></div>
              {editing && q.id && <Button type="button" variant="outline" size="sm" disabled={busy} onClick={() => void showHistory(q)}>Version history</Button>}
              {history && history.questionId === q.id && <div className="space-y-3 break-words rounded-md border bg-muted/30 p-4">{history.versions.map(version => <div key={version.revisionNumber} className="space-y-1 border-b pb-2"><p className="font-medium">Version {version.revisionNumber}</p><p className="whitespace-pre-wrap text-sm">{version.content}</p><p className="whitespace-pre-wrap text-sm text-slate-600">Suggested answer: {version.explanation}</p>{hasPermission("QUESTION_UPDATE") && <Button type="button" variant="outline" size="sm" disabled={busy} onClick={() => void restoreVersion(q, version.revisionNumber)}>Restore</Button>}</div>)}</div>}
            </div>
          </article>)}</div>
          {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
          {flaggedQuestions.size > 10 && <p className="text-sm text-muted-foreground">Flag up to 10 questions at a time to regenerate.</p>}
        </div>
        <DialogFooter className="mx-0 mb-0 shrink-0 border-t border-border bg-background px-6 py-4 sm:flex-wrap sm:justify-between sm:px-8">
          <div className="flex flex-wrap gap-2">{(!editing || (hasPermission("QUESTION_UPDATE") && hasPermission("QUESTION_CREATE"))) && <><Button type="button" variant="outline" disabled={busy || questions.length >= 100} onClick={addQuestion}>Add question</Button>{editing && <Button type="button" variant="outline" disabled={busy || questions.length >= 100} onClick={() => { setGenerationMode("append"); setReviewOpen(false); setFormOpen(true); setError(""); }}><Sparkles className="h-4 w-4" /> Generate with AI</Button>}</>}</div>
          <div className="flex flex-wrap gap-2 sm:justify-end">
            {!editing && draftSource === "ai" && <Button variant="outline" disabled={busy || flaggedQuestions.size === 0 || flaggedQuestions.size > 10} onClick={() => { setGenerationMode("replace"); setReviewOpen(false); setFormOpen(true); setError(""); }}>Regenerate flagged</Button>}
            {(!editing ? hasPermission("QUESTION_CREATE") : hasPermission("QUESTION_UPDATE")) && <Button disabled={busy || (!editing && selectedQuestions.size === 0)} onClick={() => void save()}>{busy ? "Saving..." : "Save question set"}</Button>}
          </div>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  </div></MainLayout>;
}
