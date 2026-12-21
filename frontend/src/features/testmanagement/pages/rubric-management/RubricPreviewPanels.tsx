import { targetLevelLabel } from "../../utils/interview_target_levels";
import { useEffect, useRef, useState } from "react";
import { CheckCircle2, LoaderCircle, Sparkles, Scale } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/shared/components/ui/button";
import { Label } from "@/shared/components/ui/label";
import { Textarea } from "@/shared/components/ui/textarea";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/shared/components/ui/dialog";
import { criteriaLabel, criterionColour, points, sampleCriteria, type Criterion } from "./rubric-preview.data";

export function CriteriaPreview({ criteria }: { criteria: Criterion[] }) {
  return <div className="space-y-4">{criteria.length ? criteria.map((item, index) => <article key={item.id} className="rounded-xl border border-slate-200 bg-white p-5">
    <div className="flex items-start justify-between gap-4"><div className="flex gap-3"><span className="flex size-9 shrink-0 items-center justify-center rounded bg-blue-50 font-semibold text-blue-900">{String(index + 1).padStart(2, "0")}</span><div><h3 className="font-semibold">{item.name || "Untitled criterion"}</h3>{item.targetLevel && <p className="mt-1 text-xs font-semibold text-violet-800">Target: {targetLevelLabel(item.targetLevel)}</p>}<p className="mt-2 whitespace-pre-wrap text-sm leading-6 text-slate-600">{item.description || "No grading guidance provided."}</p></div></div><div className="shrink-0 text-right"><strong className="text-blue-900">{Number(item.points || 0).toFixed(2).replace(/0$/, "")} pts</strong><p className="mt-1 text-xs text-slate-500">{Math.round(Number(item.points || 0) * 100) / 10}% allocation</p></div></div>
    {!!item.levels?.length && <ul aria-label={`Performance levels for ${item.name || `criterion ${index + 1}`}`} className="mt-4 grid gap-2 sm:grid-cols-2 lg:grid-cols-3">{item.levels.map(level => <li key={`${level.label}-${level.minScore}`} className="rounded-lg border border-slate-200 bg-[#f8f9ff] p-3 text-xs"><p className="flex justify-between gap-2 font-semibold"><span>{level.label}</span><span className="font-mono tabular-nums text-blue-900">{level.minScore}–{level.maxScore}</span></p>{level.description && <p className="mt-1 text-slate-600">{level.description}</p>}</li>)}</ul>}
  </article>) : <p className="rounded-lg border border-dashed p-6 text-sm text-slate-500">No criteria yet. Add a criterion to start building your rubric.</p>}</div>;
}
export function ScoringSummary({ criteria }: { criteria: Criterion[] }) {
  const total = points(criteria);
  const valid = total === 10 && criteria.length > 0 && criteria.every(item => Number(item.points) > 0);
  return <aside className="space-y-5 rounded-xl border border-slate-200 bg-white p-6" aria-label="Scoring summary">
    <h2 className="flex items-center gap-2 text-lg font-semibold"><Scale className="size-5 text-blue-800" />Scoring summary</h2>
    <div className="rounded-lg bg-[#eff4ff] p-5 text-center"><p className="text-xs font-semibold uppercase tracking-wide text-slate-600">Total points</p><p className="my-3 font-mono text-4xl font-bold text-blue-900">{total.toFixed(2).replace(/0$/, "")}<span className="text-lg font-normal text-slate-600"> / 10</span></p><span className={`inline-flex items-center gap-1 rounded-full px-3 py-1 text-xs font-semibold ${valid ? "bg-emerald-100 text-emerald-800" : "bg-amber-100 text-amber-800"}`}>{valid && <CheckCircle2 className="size-3.5" />}{valid ? "Valid total · 100%" : "Allocation incomplete"}</span><p className="mt-3 text-xs text-slate-500">{criteriaLabel(criteria.length)} configured</p></div>
    <div className="space-y-3"><p className="text-xs font-semibold">Point allocation</p><div className="flex h-2 overflow-hidden rounded-full bg-slate-100">{criteria.map((item, index) => <span key={item.id} style={{ backgroundColor: criterionColour(index), width: `${Math.max(0, Math.min(100, Number(item.points) * 10 || 0))}%` }} />)}</div>{criteria.map((item, index) => <div key={item.id} className="flex justify-between gap-3 text-xs"><span className="flex min-w-0 items-center gap-2 truncate text-slate-600"><span aria-hidden className="size-2 shrink-0 rounded-full" style={{ backgroundColor: criterionColour(index) }} />{item.name || `Criterion ${index + 1}`}</span><strong className="shrink-0 tabular-nums">{Number(item.points || 0)} pts · {Math.round(Number(item.points || 0) * 100) / 10}%</strong></div>)}</div>
    <p className={`rounded-lg p-3 text-xs leading-5 ${valid ? "bg-emerald-50 text-emerald-800" : "bg-amber-50 text-amber-900"}`}>{valid ? "Points total exactly 10. Review the names and guidance before saving." : total < 10 ? `Add ${Number((10 - total).toFixed(2))} points to reach the required total of 10.` : `Reduce the total by ${Number((total - 10).toFixed(2))} points.`}</p>
  </aside>;
}
interface RubricAiDialogProps {
  questionContext?: string;
  live?: boolean;
  /** objective: nội dung câu hỏi (questionContext) hoặc mục tiêu người dùng nhập trong hộp thoại. */
  onGenerate?: (count: number, instructions: string, objective: string) => Promise<Criterion[]>;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  hasCriteria: boolean;
  onApply: (criteria: Criterion[]) => void;
}

export function RubricAiPreviewDialog({ open, onOpenChange, hasCriteria, onApply, questionContext, live = false, onGenerate }: RubricAiDialogProps) {
  const [objective, setObjective] = useState("");
  const [count, setCount] = useState(3);
  const [instructions, setInstructions] = useState("");
  const [proposal, setProposal] = useState<Criterion[]>();
  const [replace, setReplace] = useState(false);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  const request = useRef(0);
  const busy = useRef(false);
  useEffect(() => () => { request.current++; }, []);
  function close() {
    if (busy.current) return;
    setProposal(undefined); setReplace(false); setError(""); onOpenChange(false);
  }
  async function generate() {
    if (busy.current || !(questionContext ?? objective).trim()) return;
    const version = ++request.current;
    busy.current = true;
    setPending(true); setError("");
    try {
      if (live && !onGenerate) throw new Error("Rubric generation is unavailable. Check grading-service and retry.");
      const result = live ? await onGenerate!(count, instructions.trim(), (questionContext ?? objective).trim()) : sampleCriteria(count);
      if (version === request.current) {
        setProposal(result);
        setReplace(false);
        toast.success(`Generated ${criteriaLabel(result.length)}.`);
      }
    } catch (failure) {
      if (version === request.current) setError(failure instanceof Error ? failure.message : "Unable to generate rubric criteria. Please retry.");
    } finally {
      if (version === request.current) { setPending(false); busy.current = false; }
    }
  }
  return <Dialog open={open} onOpenChange={value => { if (!value) close(); }}>
    <DialogContent className="max-h-[85dvh] overflow-y-auto sm:max-w-3xl" showCloseButton={!pending} aria-busy={pending}>
      <DialogHeader>
        <DialogTitle className="flex items-center gap-2 text-xl"><Sparkles className="text-purple-600" />Generate criteria with AI</DialogTitle>
        <DialogDescription>{live ? "Gemini uses this question to propose grading criteria. Review and edit them before saving." : "Preview a sample proposal, then review and edit the criteria before saving. No AI service is connected."}</DialogDescription>
      </DialogHeader>
      {!proposal ? <div className="space-y-4 rounded-xl bg-[#eff4ff] p-5">
        <div className="space-y-2"><Label htmlFor="rubric-ai-objective">{questionContext !== undefined ? "Current question · Read-only" : "Question or assessment objective *"}</Label><Textarea id="rubric-ai-objective" maxLength={10000} value={questionContext ?? objective} readOnly={questionContext !== undefined} disabled={pending} onChange={event => setObjective(event.target.value)} placeholder="Describe what the response should demonstrate…" rows={4} /></div>
        <div className="grid gap-4 sm:grid-cols-2"><div className="space-y-2"><Label htmlFor="rubric-ai-count">Number of criteria</Label><select id="rubric-ai-count" disabled={pending} className="w-full rounded-md border bg-white p-2" value={count} onChange={event => setCount(Number(event.target.value))}>{[3, 4, 5].map(n => <option key={n} value={n}>{n} criteria</option>)}</select></div><div><p className="text-sm font-medium">Total points</p><p className="mt-2 rounded-md bg-blue-100 p-2 font-mono font-semibold">10.0 points · Fixed</p></div></div>
        <div className="space-y-2"><Label htmlFor="rubric-ai-instructions">Additional instructions (optional)</Label><Textarea id="rubric-ai-instructions" value={instructions} disabled={pending} onChange={event => setInstructions(event.target.value)} maxLength={2000} placeholder="Topics to emphasize or avoid…" /></div>
      </div> : <>
        <div className="flex items-center gap-2 rounded-lg border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-900">
          <CheckCircle2 className="size-4 shrink-0 text-emerald-700" />
          <span>Generated {criteriaLabel(proposal.length)} ({points(proposal)} / 10 points).</span>
        </div>
        <div className="flex items-center justify-between gap-3 rounded-lg bg-purple-50 p-3 text-sm"><strong className="text-purple-800">{live ? "Gemini proposal" : "Sample proposal"} · {proposal.length} criteria</strong><span>{points(proposal)} / 10 points</span></div>
        <p className="text-xs text-slate-500">{live ? "This proposal has not been saved. Use it to populate the editor, then review and adjust the criteria." : "This is a fixed sample for evaluating the interface, not an AI analysis of your objective."}</p>
        <CriteriaPreview criteria={proposal} />
      </>}
      {pending && <div role="status" className="space-y-2.5 rounded-xl border border-purple-200 bg-purple-50 p-4 text-sm text-purple-900 shadow-xs"><p className="flex items-center gap-2.5 font-semibold"><LoaderCircle className="size-5 shrink-0 animate-spin text-purple-700" />Generating rubric with Gemini… Your existing criteria are preserved.</p><div className="h-1.5 w-full overflow-hidden rounded-full bg-purple-200"><div className="h-full w-2/3 animate-pulse rounded-full bg-purple-600" /></div></div>}
      {error && <div role="alert" className="space-y-2 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-900"><p className="font-semibold">Unable to generate criteria</p><p>{error}</p><p>Your question and existing criteria have not changed.</p></div>}
      {replace && <p role="alert" className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900">Your existing criteria will be replaced. Continue?</p>}
      <DialogFooter>
        <Button variant="outline" disabled={pending} onClick={close}>Cancel</Button>
        {proposal ? <>
          <Button variant="outline" disabled={pending} onClick={() => { setProposal(undefined); setReplace(false); setError(""); }}>Adjust request</Button>
          <Button className="bg-blue-800 text-white hover:bg-blue-900" disabled={pending} onClick={() => { if (hasCriteria && !replace) { setReplace(true); return; } onApply(proposal); close(); }}>{replace ? "Replace criteria" : "Use these criteria"}</Button>
        </> : <Button className={`bg-purple-600 text-white hover:bg-purple-700 ${pending ? "min-h-12 px-5 py-3 text-sm font-semibold shadow-md ring-2 ring-purple-300/70 disabled:opacity-100" : ""}`} disabled={pending || !(questionContext ?? objective).trim()} onClick={() => void generate()}>
          {pending ? <LoaderCircle className="size-5 shrink-0 animate-spin" /> : <Sparkles />}{pending ? "Generating…" : error ? "Retry generation" : live ? "Generate criteria" : "Generate sample proposal"}
        </Button>}
      </DialogFooter>
    </DialogContent>
  </Dialog>;
}
