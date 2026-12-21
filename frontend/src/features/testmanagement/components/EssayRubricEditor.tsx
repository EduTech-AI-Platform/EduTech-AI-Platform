import { useState } from "react";
import { LoaderCircle, Sparkles } from "lucide-react";
import { generateRubricCriteria } from "@/features/testmanagement/api/rubric_generation_http.api";
import { mapCriteriaToApi, mapCriteriaToUi } from "@/features/testmanagement/api/question_rubric_http.api";
import { points } from "@/features/testmanagement/pages/rubric-management/rubric-preview.data";
import type { Criterion } from "@/features/testmanagement/pages/rubric-management/rubric-preview.data";
import { CriterionListEditor } from "./rubric/CriterionListEditor";
import { CriteriaPreview } from "@/features/testmanagement/pages/rubric-management/RubricPreviewPanels";
import type { RubricCriterionDTO } from "@/features/testmanagement/types";
import { Button } from "@/shared/components/ui/button";
import { Input } from "@/shared/components/ui/input";
import { Label } from "@/shared/components/ui/label";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/shared/components/ui/dialog";

interface EssayRubricEditorProps {
  questionContent: string;
  title: string;
  criteria: RubricCriterionDTO[];
  onChange: (update: { rubricTitle: string; rubricCriteria: RubricCriterionDTO[] }) => void;
  disabled?: boolean;
  /** Bật sau lần lưu lỗi: đánh dấu tiêu chí chưa điền đủ. */
  showIncomplete?: boolean;
}

export function EssayRubricEditor({ questionContent, title, criteria, onChange, disabled = false, showIncomplete = false }: EssayRubricEditorProps) {
  const [aiOpen, setAiOpen] = useState(false);
  const [criterionCount, setCriterionCount] = useState(3);
  const [instructions, setInstructions] = useState("");
  const [proposal, setProposal] = useState<RubricCriterionDTO[] | null>(null);
  const [error, setError] = useState("");
  const [generating, setGenerating] = useState(false);
  // Bản nháp dạng chuỗi để gõ được "7."; chỉ nạp lại khi trang cha đưa dữ liệu mới (tải câu hỏi, áp đề xuất AI).
  const [draft, setDraft] = useState<Criterion[]>(() => mapCriteriaToUi(criteria));
  const [source, setSource] = useState(criteria);
  const [sent, setSent] = useState<RubricCriterionDTO[]>();
  if (criteria !== source) {
    setSource(criteria);
    if (criteria !== sent) setDraft(mapCriteriaToUi(criteria));
  }
  const total = points(draft);
  const emit = (next: Criterion[]) => {
    const dto = mapCriteriaToApi(next);
    setDraft(next); setSent(dto);
    onChange({ rubricTitle: title, rubricCriteria: dto });
  };

  const generate = async () => {
    setGenerating(true);
    setError("");
    try {
      const generated = await generateRubricCriteria({
        questionTitle: questionContent.trim().slice(0, 255) || "Essay question",
        questionContent,
        questionType: "ESSAY",
        criterionCount,
        additionalInstructions: instructions,
      });
      setProposal(generated.map((item, index) => ({
        displayOrder: index + 1,
        name: item.name,
        description: item.description,
        maxScore: Number(item.points),
      })));
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not generate a rubric suggestion.");
    } finally {
      setGenerating(false);
    }
  };

  return <section className="space-y-4 rounded-md border bg-white p-4">
    <div className="flex flex-wrap items-start justify-between gap-3">
      <div><h3 className="font-semibold">Grading rubric</h3><p className="mt-1 text-xs text-muted-foreground">Allocate exactly 10 points across the criteria.</p></div>
      <Button type="button" variant="outline" size="sm" disabled={disabled || !questionContent.trim()} onClick={() => { setProposal(null); setError(""); setAiOpen(true); }}><Sparkles className="mr-2 size-4" />Suggest with AI</Button>
    </div>
    <div className="grid gap-2"><Label htmlFor="essay-rubric-title">Rubric name *</Label><Input id="essay-rubric-title" maxLength={255} value={title} disabled={disabled} onChange={(event) => onChange({ rubricTitle: event.target.value, rubricCriteria: criteria })} placeholder="e.g. Essay grading rubric" /></div>
    {disabled ? <CriteriaPreview criteria={draft} /> : <CriterionListEditor title={null} criteria={draft} onChange={emit} showIncomplete={showIncomplete} />}
    <div className={`flex justify-between border-t pt-3 text-sm font-medium ${Math.round(total * 100) === 1000 ? "text-emerald-700" : "text-destructive"}`}><span>Total points</span><span>{total.toFixed(2)} / 10</span></div>

    <Dialog open={aiOpen} onOpenChange={setAiOpen}><DialogContent className="max-h-[85vh] overflow-y-auto sm:max-w-2xl"><DialogHeader><DialogTitle>AI rubric suggestion</DialogTitle><DialogDescription>Review the proposed criteria before applying them to this question.</DialogDescription></DialogHeader>
      <div className="space-y-4"><div className="rounded-lg bg-muted/40 p-3"><p className="mb-1 text-xs font-medium text-muted-foreground">Question context</p><p className="whitespace-pre-wrap text-sm">{questionContent || "Enter question content first."}</p></div><div className="grid gap-3 sm:grid-cols-2"><div className="grid gap-2"><Label htmlFor="essay-ai-count">Number of criteria</Label><select id="essay-ai-count" className="h-10 rounded-md border bg-background px-3 text-sm" value={criterionCount} onChange={(event) => setCriterionCount(Number(event.target.value))}><option value={3}>3 criteria</option><option value={4}>4 criteria</option><option value={5}>5 criteria</option></select></div><div className="grid gap-2"><Label htmlFor="essay-ai-instructions">Additional instructions</Label><Input id="essay-ai-instructions" maxLength={2000} value={instructions} onChange={(event) => setInstructions(event.target.value)} placeholder="Optional focus or grading context" /></div></div>
        {error && <p role="alert" className="rounded-md bg-destructive/10 p-3 text-sm text-destructive">{error}</p>}
        {proposal && <div className="space-y-2 rounded-lg border p-3"><p className="text-sm font-semibold">Suggested criteria · {proposal.reduce((sum, item) => sum + item.maxScore, 0).toFixed(2)} / 10 points</p>{proposal.map((item, index) => <article key={index} className="rounded-md bg-muted/40 p-3"><div className="flex justify-between gap-3 text-sm font-medium"><span>{item.name}</span><span>{item.maxScore} pts</span></div><p className="mt-1 text-sm text-muted-foreground">{item.description}</p></article>)}</div>}
      </div><DialogFooter><Button type="button" variant="outline" onClick={() => setAiOpen(false)}>Cancel</Button>{proposal ? <><Button type="button" variant="outline" onClick={generate} disabled={generating}>{generating ? "Generating…" : "Regenerate"}</Button><Button type="button" onClick={() => { onChange({ rubricTitle: title || "Essay rubric", rubricCriteria: proposal }); setAiOpen(false); }}>Use suggestion</Button></> : <Button type="button" onClick={generate} disabled={generating || !questionContent.trim()}>{generating ? <><LoaderCircle className="mr-2 size-4 animate-spin" />Generating…</> : <><Sparkles className="mr-2 size-4" />Generate rubric</>}</Button>}</DialogFooter>
    </DialogContent></Dialog>
  </section>;
}
