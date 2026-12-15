import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useLocation, useNavigate, useParams } from "react-router-dom";
import { ArrowLeft, BookOpen, CheckCircle2, Copy, ExternalLink, Eye, FileText, History, Library, LoaderCircle, Pencil, Plus, RefreshCw, Save, Search, Sparkles } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/shared/components/ui/button";
import { Input } from "@/shared/components/ui/input";
import { Label } from "@/shared/components/ui/label";
import { Textarea } from "@/shared/components/ui/textarea";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/shared/components/ui/dialog";
import { MainLayout } from "@/shared/components/layout/MainLayout";
import { ReviewStitchLayout } from "../../components/peer-review/ReviewStitchLayout";
import { createQuestionRubricHttpGateway, extractQuestionRubricError } from "../../api/question_rubric_http.api";
import { CriteriaPreview, RubricAiPreviewDialog, ScoringSummary } from "../rubric-management/RubricPreviewPanels";
import { criteriaLabel, points, type Criterion, type PreviewRubric } from "../rubric-management/rubric-preview.data";
import { LibraryRubricPicker } from "./LibraryRubricPicker";
import { CriterionListEditor } from "../../components/rubric/CriterionListEditor";
import { loadPreviewQuestions, newQuestionDraft, QUESTION_PREVIEW_STORAGE, validateQuestionDraft, type PreviewQuestion, type QuestionRevision, type QuestionRubricGateway, type RubricGenerationInput } from "./question-rubric-preview.data";

const PREVIEW_ROOT = "/preview/question-rubrics";
const LIVE_ROOT = "/question-rubrics";
const DEFAULT_BANKS = ["Java Fundamentals", "Programming Challenges", "Software Architecture"];
const primary = "bg-[#1e40af] text-white hover:bg-blue-900";
const panel = "rounded-xl border border-slate-200 bg-white p-5 sm:p-6";
const selectClass = "h-10 w-full rounded-md border border-slate-200 bg-[#eff4ff] px-3 text-sm";

export function QuestionRubricPreviewContent({ gateway }: { gateway?: QuestionRubricGateway }) {
  const { questionId } = useParams();
  const location = useLocation();
  const navigate = useNavigate();
  const isPreviewRoute = location.pathname.startsWith("/preview/");
  const liveMode = Boolean(gateway) || !isPreviewRoute;
  const rootPath = isPreviewRoute ? PREVIEW_ROOT : LIVE_ROOT;
  const activeGateway = useMemo(
    () => (liveMode ? (gateway ?? createQuestionRubricHttpGateway()) : undefined),
    [gateway, liveMode],
  );

  const [questions, setQuestions] = useState<PreviewQuestion[]>(() => (liveMode ? [] : loadPreviewQuestions()));
  const [bankOptions, setBankOptions] = useState<string[]>(DEFAULT_BANKS);
  const [loading, setLoading] = useState<boolean>(liveMode);
  const [saving, setSaving] = useState<boolean>(false);
  const [apiError, setApiError] = useState<string>("");
  const [notice, setNotice] = useState("");
  const [storageError, setStorageError] = useState(false);
  const [search, setSearch] = useState("");
  const loadSequence = useRef(0);

  const creating = location.pathname.endsWith("/create");
  const editing = location.pathname.endsWith("/edit");
  const current = questions.find((item) => item.id === questionId);

  const refreshLiveQuestions = useCallback(async (targetQuestionId?: string) => {
    if (!activeGateway) return;
    const sequence = ++loadSequence.current;
    setLoading(true); setApiError("");
    try {
      if (creating || targetQuestionId) {
        const [banks, detail] = await Promise.all([
          activeGateway.listBankNames?.() ?? Promise.resolve(DEFAULT_BANKS),
          targetQuestionId ? activeGateway.getQuestion(targetQuestionId, false) : Promise.resolve(undefined),
        ]);
        if (sequence !== loadSequence.current) return;
        if (detail) setQuestions(current => [detail, ...current.filter(item => item.id !== detail.id)]);
        if (banks.length) setBankOptions(banks);
      } else {
        const result = await activeGateway.listQuestions();
        if (sequence !== loadSequence.current) return;
        setQuestions(result.questions);
        if (result.bankNames.length) setBankOptions(result.bankNames);
      }
    } catch (error) {
      if (sequence === loadSequence.current) setApiError(extractQuestionRubricError(error));
    } finally {
      if (sequence === loadSequence.current) setLoading(false);
    }
  }, [activeGateway, creating]);

  useEffect(() => {
    if (!activeGateway) return;
    // This effect synchronizes the route with the external question API.
    void refreshLiveQuestions(editing && questionId ? questionId : undefined);
  }, [activeGateway, editing, questionId, refreshLiveQuestions]);

  async function loadHistory(id: string) {
    if (!activeGateway?.getHistory) return;
    const history = await activeGateway.getHistory(id);
    setQuestions(current => current.map(item => item.id === id ? { ...item, historyLoaded: true,
      revisions: [item.revisions[0], ...history.filter(revision => revision.version < item.revisions[0].version)] } : item));
  }

  async function save(draft: QuestionRevision): Promise<boolean> {
    if (!activeGateway) {
      const revision = { ...draft, version: current ? current.revisions[0].version + 1 : 1, savedAt: new Date().toISOString().slice(0, 10) };
      const next = current
        ? questions.map((item) => (item.id === current.id ? { ...item, revisions: [revision, ...item.revisions] } : item))
        : [{ id: crypto.randomUUID(), revisions: [revision] }, ...questions];
      setQuestions(next);
      try {
        sessionStorage.setItem(QUESTION_PREVIEW_STORAGE, JSON.stringify(next));
        setStorageError(false);
      } catch {
        setStorageError(true);
      }
      navigate(rootPath);
      setNotice(current ? "Question and its rubric updated together in this preview. The previous version is preserved." : "Question and its rubric saved together in this preview.");
      toast.success(current ? "Question and rubric updated." : "Question and rubric created.");
      return true;
    }

    setSaving(true);
    setApiError("");
    try {
      const savedQuestion = await activeGateway.saveQuestion(draft, current);
      setQuestions((prev) => {
        const exists = prev.some((item) => item.id === savedQuestion.id);
        return exists ? prev.map((item) => (item.id === savedQuestion.id ? savedQuestion : item)) : [savedQuestion, ...prev];
      });
      if (savedQuestion.revisions[0]?.bank && !bankOptions.includes(savedQuestion.revisions[0].bank)) {
        setBankOptions((prev) => [...prev, savedQuestion.revisions[0].bank]);
      }
      navigate(rootPath);
      setNotice(draft.libraryRubric ? `Question saved. It uses the library rubric "${draft.libraryRubric.title}".` : current ? "Question and its rubric updated together. The previous version is preserved." : "Question and its rubric saved together.");
      toast.success(draft.libraryRubric ? "Question saved." : current ? "Question and rubric updated." : "Question and rubric created.");
      return true;
    } catch (error) {
      setApiError(extractQuestionRubricError(error));
      return false;
    } finally {
      setSaving(false);
    }
  }

  return <div className={`mx-auto w-full ${isPreviewRoute ? "max-w-[1440px] py-7" : "max-w-7xl pb-6"} space-y-6 text-[#0b1c30]`}>
    {!liveMode && (
      <p className="rounded-lg border border-blue-100 bg-blue-50 px-4 py-3 text-xs leading-5 text-blue-900"><strong>UI preview</strong> · Essay and Coding questions with their own rubrics. Saved changes stay in this tab only; no live API or AI service is connected.</p>
    )}
    {storageError && <p role="alert" className="rounded-lg bg-amber-50 p-3 text-sm text-amber-900">Session storage is unavailable. Changes will be lost when this page reloads.</p>}
    {apiError && <div role="alert" className="flex items-center justify-between gap-3 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-900"><span>{apiError}</span><Button size="sm" variant="ghost" onClick={() => setApiError("")}>Dismiss</Button></div>}
    {notice && <div role="status" className="flex items-center justify-between gap-3 rounded-lg bg-emerald-50 p-3 text-sm text-emerald-900"><span>{notice}</span><Button size="sm" variant="ghost" onClick={() => setNotice("")}>Dismiss</Button></div>}
    {loading && (creating || editing || questions.length === 0) ? (
      <section className={`${panel} flex items-center justify-center gap-3 py-12 text-sm text-slate-600`}>
        <LoaderCircle className="size-5 animate-spin text-blue-800" />
        <span>Loading questions and rubrics…</span>
      </section>
    ) : creating || editing ? editing && !current ? <section className={panel}><h1 className="text-xl font-semibold">Question not found</h1><p className="my-3 text-sm text-slate-500">{liveMode ? "This question could not be loaded or you do not have access to its question bank." : "This question may belong to a different preview session."}</p><Button onClick={() => navigate(rootPath)}>Back to questions</Button></section> : <QuestionEditor key={`${location.pathname}-${current?.updatedAt ?? "new"}`} question={current} bankOptions={bankOptions} saving={saving} live={liveMode} onGenerateRubric={activeGateway?.generateRubric} onListLibrary={activeGateway?.listLibraryRubrics} onLoadHistory={activeGateway?.getHistory && current ? () => loadHistory(current.id) : undefined} onSave={save} onCancel={() => navigate(rootPath)} /> : <>
      <div className="flex flex-wrap items-end justify-between gap-4"><div><p className="mb-2 text-xs font-semibold uppercase tracking-wider text-blue-800">Question bank / Question rubrics</p><h1 className="text-3xl font-bold">Questions & rubrics</h1><p className="mt-2 text-sm text-slate-600">Create a question and its grading criteria in one place.</p></div><Button className={`${primary} h-11`} onClick={() => { setNotice(""); setApiError(""); navigate(`${rootPath}/create`); }}><Plus />Create question</Button></div>
      <div className={`${panel} space-y-5`}><div className="relative max-w-xl"><Search className="absolute left-3 top-3 size-4 text-slate-400" /><Input className="h-10 pl-10" aria-label="Search questions" placeholder="Search by title, question content or question bank…" value={search} onChange={event => setSearch(event.target.value)} /></div><div className="overflow-x-auto"><table className="w-full min-w-[650px] text-left text-sm"><thead className="bg-[#eff4ff] text-xs text-slate-600"><tr>{["Question", "Type", "Rubric", "Updated", "Actions"].map(label => <th className="px-4 py-3 font-semibold" key={label}>{label}</th>)}</tr></thead><tbody>{questions.filter(item => `${item.revisions[0].title} ${item.revisions[0].content} ${item.revisions[0].bank}`.toLowerCase().includes(search.toLowerCase())).map(item => { const version = item.revisions[0]; return <tr key={item.id} className="border-b border-slate-100"><td className="max-w-md px-4 py-5"><button className="text-left font-semibold text-blue-900 hover:underline" onClick={() => navigate(`${rootPath}/${item.id}/edit`)}>{version.title}</button><p className="mt-1 line-clamp-1 text-xs text-slate-500">{version.content}</p><p className="mt-2 text-xs text-slate-400">{version.bank}</p></td><td className="px-4 py-5"><span className="rounded bg-blue-50 px-2 py-1 text-xs font-semibold text-blue-900">{version.type === "ESSAY" ? "Essay" : "Coding"}</span></td><td className="whitespace-nowrap px-4 py-5"><strong className="text-xs">{criteriaLabel(version.criteria.length)} · {points(version.criteria)} points</strong><p className="mt-1 text-xs text-slate-500">Version {version.version}</p>{version.libraryRubric && <p className="mt-1 flex items-center gap-1 text-xs font-medium text-blue-800"><Library className="size-3.5" />Library · {version.libraryRubric.title}</p>}</td><td className="px-4 py-5 text-xs text-slate-500">{version.savedAt}</td><td className="px-4 py-5"><Button variant="outline" size="sm" aria-label={`Edit ${version.title}`} onClick={() => { setNotice(""); setApiError(""); navigate(`${rootPath}/${item.id}/edit`); }}><Pencil className="size-4" />Edit question</Button></td></tr>; })}</tbody></table></div>{!questions.length ? <p className="p-8 text-center text-sm text-slate-500">No questions yet. Create the first question and its rubric.</p> : !questions.some(item => `${item.revisions[0].title} ${item.revisions[0].content} ${item.revisions[0].bank}`.toLowerCase().includes(search.toLowerCase())) && <p className="p-8 text-center text-sm text-slate-500">No questions found. Try another search.</p>}</div>
    </>}
  </div>;
}

function QuestionEditor({ question, bankOptions, saving, onSave, onCancel, live = false, onGenerateRubric, onLoadHistory, onListLibrary }: { onListLibrary?: () => Promise<PreviewRubric[]>; onLoadHistory?: () => Promise<void>; live?: boolean; onGenerateRubric?: (input: RubricGenerationInput) => Promise<Criterion[]>; question?: PreviewQuestion; bankOptions: string[]; saving: boolean; onSave: (draft: QuestionRevision) => Promise<boolean>; onCancel: () => void }) {
  const [draft, setDraft] = useState<QuestionRevision>(() => structuredClone(question?.revisions[0] ?? newQuestionDraft()));
  const [dirty, setDirty] = useState(false);
  const [errors, setErrors] = useState<string[]>([]);
  const [preview, setPreview] = useState(false);
  const [history, setHistory] = useState<QuestionRevision>();
  const [discard, setDiscard] = useState(false);
  const [aiOpen, setAiOpen] = useState(false);
  const [criterionNotice, setCriterionNotice] = useState("");
  const [historyLoading, setHistoryLoading] = useState(false);
  const [historyError, setHistoryError] = useState("");
  const [pickerOpen, setPickerOpen] = useState(false);
  const [attempted, setAttempted] = useState(false);
  const library = draft.libraryRubric;
  const rubricRef = useRef<HTMLElement>(null);
  const original = question?.revisions[0];
  const nextVersion = (original?.version ?? 0) + 1;
  const questionChanged = !!original && (draft.content !== original.content || draft.title !== original.title || draft.type !== original.type);
  const availableBanks = useMemo(() => {
    const merged = new Set<string>(bankOptions.length ? bankOptions : DEFAULT_BANKS);
    if (draft.bank) merged.add(draft.bank);
    return Array.from(merged);
  }, [bankOptions, draft.bank]);
  useEffect(() => { if (!dirty) return; const warn = (event: BeforeUnloadEvent) => { event.preventDefault(); event.returnValue = ""; }; window.addEventListener("beforeunload", warn); return () => window.removeEventListener("beforeunload", warn); }, [dirty]);
  function update(change: Partial<QuestionRevision>) { setDraft(current => ({ ...current, ...change })); setDirty(true); }
  async function submit() {
    const validation = validateQuestionDraft(draft);
    setErrors(validation);
    setAttempted(true);
    if (!validation.length) {
      const ok = await onSave({
        ...draft,
        title: draft.title.trim(),
        content: draft.content.trim(),
        criteria: draft.criteria.map(item => ({ ...item, name: item.name.trim(), description: item.description.trim() })),
      });
      if (ok) {
        setDirty(false);
      }
    }
  }
  async function fetchHistory() {
    if (!onLoadHistory || historyLoading) return;
    setHistoryLoading(true); setHistoryError("");
    try { await onLoadHistory(); } catch (error) { setHistoryError(extractQuestionRubricError(error)); }
    finally { setHistoryLoading(false); }
  }
  function useLibraryRubric(rubric: PreviewRubric) {
    const latest = rubric.versions[0];
    update({ libraryRubric: { id: rubric.id, title: latest.title }, criteria: structuredClone(latest.criteria) });
    setPickerOpen(false); setErrors([]);
    setCriterionNotice(`Using library rubric "${latest.title}".`);
  }
  function editCopy() {
    // Id mới không phải UUID: server tạo rubric riêng cho câu hỏi, rubric thư viện giữ nguyên.
    update({ libraryRubric: undefined, criteria: draft.criteria.map(item => ({ ...item, id: `copy-${crypto.randomUUID()}` })) });
    setCriterionNotice("Criteria copied. Changes now apply only to this question.");
  }
  function cancel() { if (dirty) setDiscard(true); else onCancel(); }
  return <>
    <Button variant="ghost" className="-ml-3 text-blue-900" onClick={cancel}><ArrowLeft />Back to questions</Button>
    <div className="flex flex-wrap items-start justify-between gap-3"><div><p className="mb-2 text-xs font-semibold uppercase tracking-wider text-blue-800">Question bank / {question ? "Edit question" : "Create question"}</p><h1 className="text-3xl font-bold">{question ? "Edit question" : "Create question"}</h1><p className="mt-2 text-sm text-slate-600">Write your question, then define its grading rubric below or choose one from the library.</p></div>{question && <span className="rounded bg-blue-100 px-3 py-2 text-xs font-semibold text-blue-900">Current rubric: Version {original?.version}</span>}</div>
    {question && <p className="rounded-lg bg-blue-50 p-4 text-sm leading-6 text-blue-900">{library ? `Saving changes creates Version ${nextVersion} of this question. The library rubric is not changed.` : `Saving changes creates Version ${nextVersion} of this question and its rubric.`} Existing review snapshots stay unchanged.</p>}
    {questionChanged && <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-amber-200 bg-amber-50 p-4"><div><p className="text-sm font-semibold text-amber-900">Question content changed</p><p className="mt-1 text-xs text-amber-800">Review the rubric to ensure its criteria still match. Your criteria have not been changed automatically.</p></div><Button variant="outline" size="sm" onClick={() => rubricRef.current?.scrollIntoView({ behavior: "smooth", block: "start" })}>Review rubric</Button></div>}
    {errors.length > 0 && <div role="alert" className="rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-800"><strong>Check the question and rubric</strong><ul className="mt-2 list-inside list-disc space-y-1">{errors.map(error => <li key={error}>{error}</li>)}</ul></div>}
    <div className="grid items-start gap-6 xl:grid-cols-[minmax(0,1fr)_300px]"><div className="min-w-0 space-y-6"><section className={`${panel} space-y-5`}><h2 className="flex items-center gap-2 text-lg font-semibold"><FileText className="size-5 text-blue-900" />General information</h2>
      <div className="space-y-2"><Label htmlFor="question-bank">Question bank *</Label><select id="question-bank" value={draft.bank} onChange={event => update({ bank: event.target.value })} className={selectClass}>{availableBanks.map(bankName => <option key={bankName} value={bankName}>{bankName}</option>)}</select></div>
      <div className="space-y-2"><Label htmlFor="question-type">Question type *</Label><select id="question-type" className={selectClass} value={draft.type} onChange={event => update({ type: event.target.value as QuestionRevision["type"] })}><option value="ESSAY">Essay</option><option value="CODING">Coding</option></select><p className="text-xs text-slate-500">Essay and Coding questions are graded with a rubric.</p></div>
      <div className="space-y-2"><div className="flex justify-between gap-2 text-xs"><Label htmlFor="question-title">Question title *</Label><span className="text-slate-400">{draft.title.length} / 255</span></div><Input id="question-title" maxLength={255} required placeholder="e.g. Explain encapsulation in Java" value={draft.title} onChange={event => update({ title: event.target.value })} /></div>
      <div className="space-y-2"><Label htmlFor="question-content">Question content *</Label><Textarea id="question-content" required maxLength={10000} rows={7} className="bg-[#eff4ff] leading-6" placeholder="Write the full question or coding specification…" value={draft.content} onChange={event => update({ content: event.target.value })} /><p className="text-right text-xs text-slate-400">{draft.content.length} / 10,000 characters</p></div>
      <div className="grid gap-4 sm:grid-cols-2"><div className="space-y-2"><Label htmlFor="question-difficulty">Difficulty</Label><select id="question-difficulty" value={draft.difficulty} onChange={event => update({ difficulty: event.target.value as QuestionRevision["difficulty"] })} className={selectClass}><option>Easy</option><option>Medium</option><option>Hard</option></select></div><div className="space-y-2"><Label htmlFor="question-tags">Tags (optional)</Label><Input id="question-tags" value={draft.tags} maxLength={255} placeholder="java, oop, concurrency" onChange={event => update({ tags: event.target.value })} /></div></div>
    </section>
    <section ref={rubricRef} className={`${panel} scroll-mt-24 space-y-5`} aria-label="Question grading rubric"><div className="flex flex-wrap items-start justify-between gap-3"><div><h2 className="flex items-center gap-2 text-lg font-semibold"><BookOpen className="size-5 text-blue-900" />Grading rubric</h2><p className="mt-2 text-xs leading-5 text-slate-500">{library ? "This question uses a rubric from the library." : "Define how this question will be assessed. Save it together with the question."}</p></div><span className="rounded bg-blue-50 px-2 py-1 text-xs font-semibold text-blue-900">{criteriaLabel(draft.criteria.length)} · {points(draft.criteria)} / 10 points</span></div>
      {library ? <div className="space-y-3 rounded-lg border border-blue-200 bg-blue-50 p-4"><div><p className="flex items-center gap-2 font-semibold text-blue-950"><Library className="size-4" />Library rubric: {library.title}</p><p className="mt-1 text-xs leading-5 text-blue-900">Criteria are read-only here. Edit them in Rubrics; changes there apply to every question that uses this rubric.</p></div><div className="flex flex-wrap gap-2"><Button asChild variant="outline" size="sm" className="bg-white"><a href={`/rubrics/${library.id}`} target="_blank" rel="noreferrer"><ExternalLink />Open in Rubrics</a></Button>{onListLibrary && <Button variant="outline" size="sm" className="bg-white" onClick={() => setPickerOpen(true)}><RefreshCw />Change rubric</Button>}<Button variant="outline" size="sm" className="bg-white" onClick={editCopy}><Copy />Edit a copy</Button></div></div>
      : null}
      {criterionNotice && <div className="flex items-center justify-between gap-3 rounded-lg border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-900"><span className="flex items-center gap-2"><CheckCircle2 className="size-4 shrink-0 text-emerald-700" />{criterionNotice}</span><Button size="sm" variant="ghost" onClick={() => setCriterionNotice("")}>Dismiss</Button></div>}

      {library ? <CriteriaPreview criteria={draft.criteria} /> : <CriterionListEditor title={null} criteria={draft.criteria} showIncomplete={attempted}
        emptyHint={`Add a rubric for this question. ${live ? "Add criteria yourself, generate a proposal with Gemini or choose a rubric from the library." : "Add criteria yourself or preview a sample AI proposal."}`}
        onChange={criteria => update({ criteria })} onAdded={number => { setCriterionNotice(`Criterion ${number} added.`); toast.success(`Criterion ${number} added.`); }}
        actions={<><Button className="border border-purple-200 bg-white text-purple-700 hover:bg-purple-50" disabled={!draft.content.trim()} title={!draft.content.trim() ? "Enter question content first" : live ? "Generate criteria for this question with Gemini" : "Preview sample criteria using the current question context"} onClick={() => setAiOpen(true)}><Sparkles />Generate with AI</Button>{onListLibrary && <Button variant="outline" onClick={() => setPickerOpen(true)}><Library />Choose from library</Button>}</>} />}
    </section></div><div className={`space-y-5 ${live ? "xl:sticky xl:top-4" : "xl:sticky xl:top-4"}`}><ScoringSummary criteria={draft.criteria} />{question && <section className={panel}><h2 className="flex items-center gap-2 font-semibold"><History className="size-4 text-blue-900" />Version history</h2><p className="mt-2 text-xs leading-5 text-slate-500">Previous question and rubric snapshots are read-only.</p>{onLoadHistory && !question.historyLoaded && <Button size="sm" variant="outline" className="mt-3 w-full" disabled={historyLoading} onClick={() => void fetchHistory()}>{historyLoading ? <LoaderCircle className="size-4 animate-spin" /> : <History className="size-4" />}{historyLoading ? "Loading history…" : "Load version history"}</Button>}{historyError && <p role="alert" className="mt-2 text-xs text-red-700">{historyError}</p>}<div className="mt-4 divide-y divide-slate-100">{question.revisions.map(revision => <div key={revision.version} className="flex items-center justify-between gap-2 py-3"><div><strong className="text-xs">Version {revision.version}{revision.version === original?.version ? " · Current" : ""}</strong><p className="mt-1 text-xs text-slate-400">{revision.savedAt}</p></div><Button variant="ghost" size="sm" aria-label={`View version ${revision.version}`} onClick={() => setHistory(revision)}><Eye className="size-4" />View</Button></div>)}</div></section>}</div></div>
    <footer className="sticky bottom-0 z-20 -mx-4 flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 bg-white/95 px-4 py-3 shadow-[0_-8px_18px_-16px_rgba(0,0,0,0.8)] backdrop-blur"><div className="flex items-center gap-3"><Button variant="ghost" onClick={cancel}>Cancel</Button><span className="text-xs text-slate-500">{dirty ? "Unsaved changes" : "No unsaved changes"}</span></div><div className="flex flex-wrap gap-2"><Button variant="outline" onClick={() => setPreview(true)}><Eye />Preview question</Button><Button className={primary} disabled={saving || (!!question && !dirty)} onClick={() => void submit()}><Save />{question ? "Save changes" : "Save question"}</Button></div></footer>
    <RubricAiPreviewDialog live={live} onGenerate={onGenerateRubric ? (criterionCount, additionalInstructions) => onGenerateRubric({
      questionTitle: draft.title, questionContent: draft.content, questionType: draft.type, criterionCount, additionalInstructions,
    }) : undefined} open={aiOpen} onOpenChange={setAiOpen} questionContext={draft.content} hasCriteria={draft.criteria.length > 0} onApply={criteria => {
      update({ criteria });
      setErrors([]);
      setCriterionNotice(`Applied ${criteriaLabel(criteria.length)} from the proposal.`);
      toast.success(`Applied ${criteriaLabel(criteria.length)}.`);
    }} />
    <Dialog open={preview || !!history} onOpenChange={open => { if (!open) { setPreview(false); setHistory(undefined); } }}><DialogContent className="max-h-[85dvh] overflow-y-auto sm:max-w-3xl"><DialogHeader><DialogTitle>{history ? `Version ${history.version} · Read-only` : "Question preview"}</DialogTitle><DialogDescription>{history ? "Saved snapshot of the question and its rubric. Viewing it does not change your draft." : "Review the question and its rubric before saving them together."}</DialogDescription></DialogHeader><div className="rounded-lg bg-[#eff4ff] p-4"><h2 className="font-semibold">{(history ?? draft).title || "Untitled question"}</h2><p className="mt-3 whitespace-pre-wrap text-sm leading-6">{(history ?? draft).content || "No question content yet."}</p><p className="mt-3 text-xs text-slate-500">{(history ?? draft).type === "ESSAY" ? "Essay" : "Coding"} · {(history ?? draft).bank}</p></div><h3 className="font-semibold">Grading rubric · {points((history ?? draft).criteria)} / 10 points</h3><CriteriaPreview criteria={(history ?? draft).criteria} /></DialogContent></Dialog>
    {onListLibrary && pickerOpen && <LibraryRubricPicker open onOpenChange={setPickerOpen} load={onListLibrary} currentId={library?.id} onPick={useLibraryRubric} />}
    <Dialog open={discard} onOpenChange={setDiscard}><DialogContent><DialogHeader><DialogTitle>Discard changes?</DialogTitle><DialogDescription>Your unsaved question and rubric changes will be lost.</DialogDescription></DialogHeader><DialogFooter><Button variant="outline" onClick={() => setDiscard(false)}>Keep editing</Button><Button variant="destructive" onClick={onCancel}>Discard changes</Button></DialogFooter></DialogContent></Dialog>
  </>;
}

export default function QuestionRubricPreviewPage() {
  const location = useLocation();
  if (location.pathname.startsWith("/preview/")) {
    return <ReviewStitchLayout><QuestionRubricPreviewContent /></ReviewStitchLayout>;
  }
  return (
    <MainLayout
      pathName={{
        "question-rubrics": "Questions & Rubrics",
        create: "Create Question",
        edit: "Edit Question",
      }}
    >
      <QuestionRubricPreviewContent />
    </MainLayout>
  );
}
