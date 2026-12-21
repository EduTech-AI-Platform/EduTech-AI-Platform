import { INTERVIEW_TARGET_LEVELS, targetLevelLabel, type InterviewTargetLevel } from "../../utils/interview_target_levels";
import { useState, type ReactNode } from "react";
import { ArrowDown, ArrowUp, ChevronRight, Plus, Trash2 } from "lucide-react";
import { Button } from "@/shared/components/ui/button";
import { Input } from "@/shared/components/ui/input";
import { Label } from "@/shared/components/ui/label";
import { Textarea } from "@/shared/components/ui/textarea";
import { CriterionLevelsEditor } from "../../pages/rubric-management/CriterionLevelsEditor";
import { criterionColour, criterionProblems, type Criterion } from "../../pages/rubric-management/rubric-preview.data";

interface Props {
  showTargetLevel?: boolean;
  defaultTarget?: InterviewTargetLevel | null;
  criteria: Criterion[];
  onChange: (criteria: Criterion[]) => void;
  /** Nút thêm cạnh "Add criterion" (AI, chọn từ thư viện…). */
  actions?: ReactNode;
  /** Tiêu đề khối; null khi trang đã có tiêu đề riêng cho phần rubric. */
  title?: string | null;
  /** Bật sau lần lưu lỗi đầu tiên: đánh dấu tiêu chí chưa điền đủ ngay trên hàng thu gọn. */
  showIncomplete?: boolean;
  emptyHint?: string;
  onAdded?: (criterionNumber: number) => void;
}

const SCALE = 10;
/** Phần trăm của thang điểm, làm tròn 1 chữ số thập phân. */
const weight = (points: string) => Math.round((Number(points) || 0) * 1000 / SCALE) / 10;
const levelsLabel = (count: number) => count ? `${count} level${count === 1 ? "" : "s"}` : "no levels";
const incomplete = (item: Criterion) => criterionProblems(item).length > 0;

/** Danh sách tiêu chí rubric dùng chung: mỗi tiêu chí là một hàng gọn, chỉ một tiêu chí mở để sửa. */
export function CriterionListEditor({ criteria, onChange, actions, title = "Grading criteria", showIncomplete = false, emptyHint, onAdded, defaultTarget, showTargetLevel = false }: Props) {
  // null: người dùng đã thu gọn hết.
  const [openId, setOpenId] = useState<string | null | undefined>(criteria[0]?.id);
  // Tiêu chí đang mở không còn (vd vừa áp đề xuất AI): mở tiêu chí đầu.
  const open = openId === null ? null : criteria.some(item => item.id === openId) ? openId : criteria[0]?.id;

  const update = (id: string, change: Partial<Criterion>) => onChange(criteria.map(item => item.id === id ? { ...item, ...change } : item));
  const move = (index: number, direction: number) => {
    const next = [...criteria];
    [next[index], next[index + direction]] = [next[index + direction], next[index]];
    onChange(next);
  };
  const remove = (index: number) => {
    const removed = criteria[index];
    const next = criteria.filter(item => item.id !== removed.id);
    if (removed.id === open) setOpenId(next[Math.max(0, index - 1)]?.id ?? null);
    onChange(next);
  };
  const add = () => {
    // Id không có dạng UUID: khi lưu, tiêu chí mới không bị gửi kèm criterionId giả.
    const id = `new-${crypto.randomUUID()}`;
    onChange([...criteria, { id, name: "", description: "", points: "", ...(showTargetLevel && { targetLevel: defaultTarget }) }]);
    setOpenId(id);
    onAdded?.(criteria.length + 1);
  };

  return <div className="space-y-3">
    <div className="flex flex-wrap items-center justify-between gap-3">
      {title !== null && <h2 className="text-lg font-semibold">{title} <span className="ml-1 text-xs font-normal text-slate-500">{criteria.length} configured</span></h2>}
      <div className="flex flex-wrap gap-2">{actions}<Button type="button" className="bg-[#1e40af] text-white hover:bg-blue-900" onClick={add}><Plus />Add criterion</Button></div>
    </div>
    {!criteria.length && <p className="rounded-xl border border-dashed border-blue-200 p-8 text-center text-sm text-slate-500">{emptyHint ?? "No criteria yet. Add a criterion to start building the rubric."}</p>}
    {criteria.length > 0 && <div className="divide-y divide-slate-100 overflow-hidden rounded-xl border border-slate-200 bg-white">
      {criteria.map((item, index) => {
        const number = index + 1;
        const isOpen = item.id === open;
        const summaryId = `criterion-summary-${item.id}`;
        const flagged = showIncomplete && incomplete(item);
        return <section key={item.id} aria-label={`Criterion ${number}`} className={isOpen ? "bg-[#f8f9ff]" : undefined}>
          <div className="flex items-center gap-2 px-3 py-2 sm:px-4">
            <button type="button" aria-expanded={isOpen} aria-label={`Criterion ${number}: ${item.name.trim() || "Untitled criterion"}${flagged ? ", incomplete" : ""}`} aria-describedby={summaryId}
              className="flex min-w-0 flex-1 items-center gap-3 rounded-md py-1 text-left outline-none focus-visible:ring-2 focus-visible:ring-blue-600" onClick={() => setOpenId(isOpen ? null : item.id)}>
              <ChevronRight aria-hidden className={`size-4 shrink-0 text-slate-400 transition-transform ${isOpen ? "rotate-90" : ""}`} />
              <span aria-hidden className="flex size-7 shrink-0 items-center justify-center rounded-full text-xs font-semibold text-white" style={{ backgroundColor: criterionColour(index) }}>{number}</span>
              <span className="min-w-0 flex-1"><span className={`block truncate font-medium ${item.name.trim() ? "text-slate-900" : "text-slate-400"}`}>{item.name.trim() || "Untitled criterion"}</span>
                <span id={summaryId} className="block text-xs tabular-nums text-slate-500">{Number(item.points) || 0} pts · {weight(item.points)}% · {levelsLabel(item.levels?.length ?? 0)}{showTargetLevel && ` · Target: ${targetLevelLabel(item.targetLevel)}`}</span></span>
              {flagged && <span className="shrink-0 rounded-full bg-amber-100 px-2 py-0.5 text-xs font-semibold text-amber-900">Incomplete</span>}
            </button>
            <div className="flex shrink-0 gap-0.5">
              <Button type="button" size="icon-sm" variant="ghost" aria-label={`Move criterion ${number} up`} disabled={index === 0} onClick={() => move(index, -1)}><ArrowUp className="size-4" /></Button>
              <Button type="button" size="icon-sm" variant="ghost" aria-label={`Move criterion ${number} down`} disabled={index === criteria.length - 1} onClick={() => move(index, 1)}><ArrowDown className="size-4" /></Button>
              <Button type="button" size="icon-sm" variant="ghost" className="text-red-600" aria-label={`Remove criterion ${number}`} onClick={() => remove(index)}><Trash2 className="size-4" /></Button>
            </div>
          </div>
          {isOpen && <div className="space-y-4 border-t border-slate-100 px-3 pb-4 pt-3 sm:px-4">
            <div className="grid gap-4 sm:grid-cols-[minmax(0,1fr)_10rem]">
              <div className="space-y-2"><Label htmlFor={`criterion-name-${item.id}`}>Criterion name *</Label><Input id={`criterion-name-${item.id}`} maxLength={255} className="bg-white" value={item.name} placeholder="e.g. Technical correctness" onChange={event => update(item.id, { name: event.target.value })} /></div>
              <div className="space-y-2"><Label htmlFor={`criterion-points-${item.id}`}>Maximum points *</Label><div className="flex items-center gap-2"><Input id={`criterion-points-${item.id}`} inputMode="decimal" className="w-20 bg-white text-right font-mono font-semibold" value={item.points} placeholder="0.0" onChange={event => update(item.id, { points: event.target.value.replace(",", ".") })} /><span className="text-xs text-slate-500">/ {SCALE}</span></div></div>
            </div>
            {showTargetLevel && <div className="space-y-2"><Label htmlFor={`criterion-target-${item.id}`}>Target competence level</Label><select id={`criterion-target-${item.id}`} aria-describedby={`criterion-target-help-${item.id}`} className="w-full rounded-md border border-input bg-background p-2 text-sm focus-visible:ring-2 focus-visible:ring-ring" value={item.targetLevel ?? ""} onChange={event => update(item.id, { targetLevel: (event.target.value || null) as InterviewTargetLevel | null })}><option value="">Not specified</option>{INTERVIEW_TARGET_LEVELS.map(level => <option key={level.value} value={level.value}>{level.label}</option>)}</select><p id={`criterion-target-help-${item.id}`} className="text-xs text-muted-foreground">Applies only to this criterion. Follow-up questions can vary in difficulty without changing this target.</p></div>}
            <div className="space-y-2"><Label htmlFor={`criterion-guidance-${item.id}`}>Grading guidance</Label><Textarea id={`criterion-guidance-${item.id}`} rows={3} maxLength={2000} className="bg-white" value={item.description} placeholder="Describe what reviewers should assess…" onChange={event => update(item.id, { description: event.target.value })} /></div>
            <p className="text-xs text-slate-500">{weight(item.points)}% of question grade</p>
            <CriterionLevelsEditor index={number} levels={item.levels ?? []} max={Number(item.points)} onChange={levels => update(item.id, { levels })} />
          </div>}
        </section>;
      })}
    </div>}
  </div>;
}
