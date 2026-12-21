import { useEffect, useMemo, useState } from "react";
import { LoaderCircle, Search } from "lucide-react";
import { Button } from "@/shared/components/ui/button";
import { Input } from "@/shared/components/ui/input";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/shared/components/ui/dialog";
import { extractQuestionRubricError } from "../../api/question_rubric_http.api";
import { CriteriaPreview } from "../rubric-management/RubricPreviewPanels";
import { criteriaLabel, points, type PreviewRubric, type RubricVersion } from "../rubric-management/rubric-preview.data";

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  load: () => Promise<PreviewRubric[]>;
  currentId?: string;
  onPick: (rubric: PreviewRubric, latest: RubricVersion) => void;
}

/** Chọn một rubric trong thư viện (trang Rubrics) để câu hỏi dùng nguyên vẹn. Rubric đã lưu trữ hiện mờ, không chọn được. */
export function LibraryRubricPicker({ open, onOpenChange, load, currentId, onPick }: Props) {
  const [rubrics, setRubrics] = useState<PreviewRubric[]>();
  const [error, setError] = useState("");
  const [search, setSearch] = useState("");
  const [selectedId, setSelectedId] = useState<string | undefined>(currentId);

  // Trang chỉ mount bộ chọn khi mở, nên mỗi lần mở tải lại: rubric có thể vừa được sửa hoặc lưu trữ ở trang Rubrics.
  useEffect(() => {
    let active = true;
    load().then(items => { if (active) setRubrics(items); }).catch(reason => { if (active) setError(extractQuestionRubricError(reason)); });
    return () => { active = false; };
  }, [load]);

  // Rubric phỏng vấn không dùng cho câu hỏi.
  const visible = useMemo(() => (rubrics ?? [])
    .filter(item => item.kind !== "INTERVIEW")
    .filter(item => item.versions[0]?.title.toLowerCase().includes(search.trim().toLowerCase()))
    .sort((left, right) => Number(left.archived) - Number(right.archived)), [rubrics, search]);
  const selected = rubrics?.find(item => item.id === selectedId && !item.archived);

  return <Dialog open={open} onOpenChange={onOpenChange}><DialogContent className="max-h-[85dvh] overflow-y-auto sm:max-w-4xl">
    <DialogHeader><DialogTitle>Choose a rubric from the library</DialogTitle><DialogDescription>The question uses the rubric as it is. Its criteria can only be changed in Rubrics, and changes there apply to every question that uses it.</DialogDescription></DialogHeader>
    <div className="relative"><Search className="absolute left-3 top-3 size-4 text-slate-400" /><Input className="h-10 pl-10" aria-label="Search library rubrics" placeholder="Search rubrics by name…" value={search} onChange={event => setSearch(event.target.value)} /></div>
    {error ? <p role="alert" className="rounded-lg bg-red-50 p-4 text-sm text-red-800">{error}</p> : !rubrics ? <p role="status" className="flex items-center gap-2 text-sm text-slate-500"><LoaderCircle className="size-4 animate-spin" />Loading rubrics…</p> : <div className="grid gap-4 md:grid-cols-[minmax(0,280px)_minmax(0,1fr)]">
      <ul aria-label="Library rubrics" className="max-h-[50dvh] space-y-2 overflow-y-auto pr-1">{visible.map(rubric => {
        const latest = rubric.versions[0];
        return <li key={rubric.id}><button type="button" disabled={rubric.archived} aria-pressed={rubric.id === selectedId}
          className={`w-full rounded-lg border p-3 text-left text-sm transition-colors ${rubric.id === selectedId ? "border-blue-700 bg-blue-50" : "border-slate-200 bg-white hover:border-blue-300"} disabled:cursor-not-allowed disabled:opacity-55`}
          onClick={() => setSelectedId(rubric.id)}>
          <span className="block font-semibold text-blue-950">{latest.title}</span>
          <span className="mt-1 block text-xs text-slate-500">{criteriaLabel(latest.criteria.length)} · {points(latest.criteria)} pts · Version {latest.number}</span>
          {rubric.archived && <span className="mt-1 block text-xs font-medium text-amber-800">Archived · restore it in Rubrics to use it</span>}
        </button></li>;
      })}{!visible.length && <li className="rounded-lg border border-dashed p-6 text-center text-sm text-slate-500">{rubrics.some(item => item.kind !== "INTERVIEW") ? "No rubrics match this search." : "The library has no rubrics yet. Create one in Rubrics."}</li>}</ul>
      <div className="min-w-0">{selected ? <CriteriaPreview criteria={selected.versions[0].criteria} /> : <p className="rounded-lg border border-dashed p-8 text-center text-sm text-slate-500">Select a rubric to preview its criteria and levels.</p>}</div>
    </div>}
    <DialogFooter><Button variant="outline" onClick={() => onOpenChange(false)}>Cancel</Button><Button className="bg-[#1e40af] text-white hover:bg-blue-900" disabled={!selected} onClick={() => { if (selected) onPick(selected, selected.versions[0]); }}>Use this rubric</Button></DialogFooter>
  </DialogContent></Dialog>;
}
