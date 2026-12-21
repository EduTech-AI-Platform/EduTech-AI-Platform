import { useEffect, useRef, useState } from "react";
import { Plus, Trash2 } from "lucide-react";
import { Button } from "@/shared/components/ui/button";
import { Input } from "@/shared/components/ui/input";
import { DecimalInput } from "../../components/rubric/DecimalInput";
import { defaultLevels, type RubricLevel } from "../../utils/rubric_levels";

const MAX_LEVELS = 5;
const columns = "sm:grid-cols-[minmax(8rem,1fr)_5.5rem_5.5rem_minmax(10rem,2fr)_2rem]";

interface Props {
  /** Số thứ tự tiêu chí (bắt đầu từ 1), dùng cho nhãn truy cập. */
  index: number;
  levels: RubricLevel[];
  /** Điểm tối đa của tiêu chí; mức mặc định chia theo giá trị này. */
  max: number;
  onChange: (levels: RubricLevel[]) => void;
}

/** Mức đánh giá hướng dẫn cho một tiêu chí: không có mức nào, hoặc 2–5 mức phủ kín 0 → điểm tối đa. */
export function CriterionLevelsEditor({ index, levels, max, onChange }: Props) {
  const [confirmRemove, setConfirmRemove] = useState(false);
  const keepRef = useRef<HTMLButtonElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const asked = useRef(false);
  // Nút đang có focus bị gỡ khi đổi chế độ: chuyển focus sang nút tương ứng.
  useEffect(() => {
    if (confirmRemove) { asked.current = true; keepRef.current?.focus(); }
    else if (asked.current) { asked.current = false; triggerRef.current?.focus(); }
  }, [confirmRemove]);
  const update = (position: number, change: Partial<RubricLevel>) => onChange(levels.map((level, i) => i === position ? { ...level, ...change } : level));
  if (!levels.length) {
    return <Button type="button" variant="outline" size="sm" aria-label={`Add levels to criterion ${index}`} disabled={!(max > 0)}
      title={max > 0 ? undefined : "Enter the maximum points first"} onClick={() => onChange(defaultLevels(max))}><Plus />Add performance levels</Button>;
  }
  return <fieldset className="space-y-3 rounded-lg border border-slate-200 bg-[#f8f9ff] p-4">
    <legend className="px-1 text-sm font-semibold">Performance levels <span className="font-normal text-slate-500">· guidance for reviewers, scores stay manual</span></legend>
    <div role="table" aria-label={`Performance levels of criterion ${index}`} className="space-y-2">
      <div role="row" className={`hidden gap-2 px-1 text-xs font-semibold uppercase tracking-wide text-slate-500 sm:grid ${columns}`}>
        <span role="columnheader">Level</span><span role="columnheader" className="text-right">From</span><span role="columnheader" className="text-right">To</span><span role="columnheader">Description</span><span role="columnheader" aria-label="Actions" />
      </div>
      {levels.map((level, position) => {
        const name = `Criterion ${index} level ${position + 1}`;
        return <div role="row" key={position} className={`grid grid-cols-2 gap-2 rounded-md border border-slate-200 bg-white p-2 sm:items-center sm:rounded-none sm:border-0 sm:bg-transparent sm:p-0 ${columns}`}>
          <span role="cell" className="col-span-2 sm:col-span-1"><Input aria-label={`${name} label`} maxLength={100} value={level.label} onChange={event => update(position, { label: event.target.value })} placeholder="Label" /></span>
          <span role="cell" className="space-y-1"><span aria-hidden className="block text-xs font-medium text-slate-500 sm:hidden">From</span><DecimalInput aria-label={`${name} minimum`} className="text-right font-mono" value={level.minScore} onValue={minScore => update(position, { minScore })} /></span>
          <span role="cell" className="space-y-1"><span aria-hidden className="block text-xs font-medium text-slate-500 sm:hidden">To</span><DecimalInput aria-label={`${name} maximum`} className="text-right font-mono" value={level.maxScore} onValue={maxScore => update(position, { maxScore })} /></span>
          <span role="cell" className="col-span-2 sm:col-span-1"><Input aria-label={`${name} description`} maxLength={2000} value={level.description} onChange={event => update(position, { description: event.target.value })} placeholder="What an answer at this level looks like" /></span>
          <span role="cell" className="col-span-2 flex justify-end sm:col-span-1"><Button type="button" size="icon-sm" variant="ghost" className="text-red-600" aria-label={`Remove ${name}`} onClick={() => onChange(levels.filter((_, i) => i !== position))}><Trash2 className="size-4" /></Button></span>
        </div>;
      })}
    </div>
    <div className="flex flex-wrap items-center justify-between gap-2">
      <Button type="button" variant="ghost" size="sm" disabled={levels.length >= MAX_LEVELS} onClick={() => onChange([...levels, { label: "", minScore: Number.NaN, maxScore: Number.NaN, description: "" }])}><Plus />Add level</Button>
      {confirmRemove
        ? <span role="group" aria-label="Confirm removing levels" className="flex flex-wrap items-center gap-2 text-xs text-red-800">Remove every level of this criterion?
          <Button type="button" size="sm" variant="destructive" onClick={() => { setConfirmRemove(false); onChange([]); }}>Remove {levels.length} levels</Button>
          <Button ref={keepRef} type="button" size="sm" variant="ghost" onClick={() => setConfirmRemove(false)}>Keep levels</Button></span>
        : <Button ref={triggerRef} type="button" variant="ghost" size="sm" className="text-red-700" aria-label={`Remove all levels from criterion ${index}`} onClick={() => setConfirmRemove(true)}>Remove all levels…</Button>}
    </div>
  </fieldset>;
}
