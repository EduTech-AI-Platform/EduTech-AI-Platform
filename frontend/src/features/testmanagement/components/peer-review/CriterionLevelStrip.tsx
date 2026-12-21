import { levelForScore, type RubricLevel } from "../../utils/rubric_levels";

const format = (value: number) => String(Math.round(value * 100) / 100);

interface Props {
  levels: RubricLevel[];
  score: number | undefined;
  disabled?: boolean;
  /** Bấm một mức để điền điểm cao nhất của mức đó; không truyền khi form chỉ xem. */
  onPick?: (value: number) => void;
}

/** Dải mức đánh giá dưới mỗi tiêu chí: tô sáng mức chứa điểm đang nhập. */
export function CriterionLevelStrip({ levels, score, disabled = false, onPick }: Props) {
  if (!levels.length) return null;
  const active = score === undefined ? undefined : levelForScore(levels, score);
  return <div role="group" aria-label="Performance levels" className="mt-3 flex flex-wrap gap-2">
    {levels.map(level => {
      const selected = active === level;
      return <button key={`${level.label}-${level.minScore}`} type="button" aria-pressed={selected} title={level.description || undefined}
        disabled={disabled || !onPick} onClick={() => onPick?.(level.maxScore)}
        className={`rounded-md border px-2.5 py-1 text-left text-xs transition-colors disabled:cursor-default ${selected
          ? "border-[#00288e] bg-[#e5eeff] font-semibold text-[#00288e] dark:border-blue-300 dark:bg-blue-950 dark:text-blue-200"
          : "border-slate-200 bg-background text-muted-foreground hover:border-blue-200 hover:bg-[#eff4ff] disabled:hover:border-slate-200 disabled:hover:bg-background dark:border-slate-700"}`}>
        <span>{level.label}</span> <span className="font-mono tabular-nums">{format(level.minScore)}–{format(level.maxScore)}</span>
      </button>;
    })}
  </div>;
}
